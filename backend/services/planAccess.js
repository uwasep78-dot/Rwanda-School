const CompanyProfile = require("../models/CompanyProfile");
const { SubscriptionPlan, CompanySubscription } = require("../models/AllModels");
const { SUBSCRIPTION_STATUS, COMPANY_VERIFICATION_STATUS } = require("../config/constants");

function isVerified(company) {
  return !!company && company.verificationStatus === COMPANY_VERIFICATION_STATUS.APPROVED;
}

async function activeSubscription(companyId) {
  if (!companyId) return null;
  const subs = await CompanySubscription.find({ companyId })
    .populate("planId")
    .sort({ createdAt: -1 })
    .lean();
  if (!subs.length) return null;
  const now = Date.now();
  const current = subs.find(
    (s) =>
      s.status === SUBSCRIPTION_STATUS.ACTIVE &&
      (!s.expiryDate || new Date(s.expiryDate).getTime() > now)
  );
  if (current) return current;
  const pending = subs.find((s) => s.status === SUBSCRIPTION_STATUS.PENDING);
  return pending || subs[0];
}

function quotaFor(subscription) {
  if (!subscription) return { max: 0, used: 0, remaining: 0 };
  const plan = subscription.planId || subscription.planSnapshot || {};
  const max = Number(plan.maxVacancies || plan.max_vacancies || 0) || 0;
  const used = Number(subscription.vacanciesUsed || 0);
  return { max, used, remaining: Math.max(0, max - used) };
}

async function quotaForId(subscription) {
  let plan = subscription.planId;
  if (plan && typeof plan === "object" && plan.maxVacancies !== undefined) {
    const used = Number(subscription.vacanciesUsed || 0);
    return { max: Number(plan.maxVacancies), used, remaining: Math.max(0, Number(plan.maxVacancies) - used) };
  }
  if (plan) {
    const SubscriptionPlan = require("../models/AllModels").SubscriptionPlan;
    const populated = await SubscriptionPlan.findById(plan).lean();
    if (populated) {
      const used = Number(subscription.vacanciesUsed || 0);
      const max = Number(populated.maxVacancies || 0);
      return { max, used, remaining: Math.max(0, max - used) };
    }
  }
  return quotaFor(subscription);
}

function snapshotMax(subscription) {
  if (!subscription) return 0;
  if (subscription.planId && typeof subscription.planId === "object" && subscription.planId.maxVacancies) {
    return Number(subscription.planId.maxVacancies);
  }
  return Number((subscription.planSnapshot && subscription.planSnapshot.maxVacancies) || 0);
}

async function assertActiveSubscription(companyId) {
  const subscription = await activeSubscription(companyId);
  if (!subscription) {
    return { ok: false, reason: "No subscription found. Subscribe to a plan before publishing vacancies.", code: "NO_SUBSCRIPTION" };
  }
  if (subscription.status === SUBSCRIPTION_STATUS.SUSPENDED) {
    return { ok: false, reason: "Your subscription is suspended. Contact the platform administrator.", code: "SUBSCRIPTION_SUSPENDED", subscription };
  }
  if (subscription.status !== SUBSCRIPTION_STATUS.ACTIVE) {
    return { ok: false, reason: "Your subscription is not active. Complete payment and admin approval first.", code: "SUBSCRIPTION_INACTIVE", subscription };
  }
  if (subscription.expiryDate && new Date(subscription.expiryDate).getTime() <= Date.now()) {
    return { ok: false, reason: "Your subscription has expired. Renew it to keep publishing vacancies.", code: "SUBSCRIPTION_EXPIRED", subscription };
  }
  const quota = await quotaForId(subscription);
  if (quota.remaining <= 0) {
    return { ok: false, reason: `You have used all ${quota.max} vacancies included in your plan. Upgrade your plan to publish more.`, code: "QUOTA_EXCEEDED", subscription, quota };
  }
  return { ok: true, subscription, quota };
}

async function assertCanPublish(company) {
  const profile = company || null;
  if (!profile) return { ok: false, reason: "Create your company profile first.", code: "NO_COMPANY_PROFILE" };
  if (!isVerified(profile)) {
    return { ok: false, reason: "Your company must be verified by an administrator before publishing vacancies.", code: "COMPANY_NOT_VERIFIED" };
  }
  return assertActiveSubscription(profile._id);
}

module.exports = {
  isVerified,
  activeSubscription,
  quotaFor,
  quotaForId,
  snapshotMax,
  assertActiveSubscription,
  assertCanPublish,
  findCompanyForUser,
  SubscriptionPlan,
};

async function findCompanyForUser(userId) {
  if (!userId) return null;
  return CompanyProfile.findOne({ userId });
}