const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth");
const CompanyProfile = require("../models/CompanyProfile");
const { assertOwnedFile } = require("../controllers/authController");
const { fileUrl } = require("../services/fileService");
const { audit } = require("../services/audit");
const { assertActiveSubscription, quotaFor, activeSubscription } = require("../services/planAccess");
const { SubscriptionPlan, CompanySubscription, Payment } = require("../models/AllModels");
const { SUBSCRIPTION_STATUS } = require("../config/constants");

// ---- Company profile ----
router.post("/profile", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const existing = await CompanyProfile.findOne({ userId: req.user.id });
    if (existing) return res.status(409).json({ message: "Profile already exists" });
    const profile = await CompanyProfile.create({ ...req.body, userId: req.user.id });
    res.status(201).json(profile);
  } catch (e) { next(e); }
});

router.get("/profile/me", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id }).lean();
    if (!profile) return res.status(404).json({ message: "No company profile" });
    const logo = profile.logoFileId ? await require("../models/FileAsset").findById(profile.logoFileId).lean() : null;
    res.json({
      ...profile,
      id: profile._id.toString(),
      logoUrl: logo ? fileUrl(logo) : profile.logoUrl || null,
    });
  } catch (e) { next(e); }
});

router.put("/profile/me", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const allowedFields = ["address", "district", "sector", "description", "website", "contactPerson", "contactPosition", "supportedTrades", "phone"];
    const patch = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    if (req.body.logoFileId) {
      const logo = await assertOwnedFile(req.body.logoFileId, req.user.id, "logo");
      patch.logoFileId = logo._id;
      patch.logoUrl = fileUrl(logo);
    }
    const profile = await CompanyProfile.findOneAndUpdate({ userId: req.user.id }, patch, { new: true });
    await audit(req, { action: "COMPANY_PROFILE_UPDATED", entityType: "CompanyProfile", entityId: profile._id, after: patch });
    res.json(profile);
  } catch (e) { next(e); }
});

// ---- Verification admin (legacy endpoints kept for the existing dashboard) ----
router.get("/admin/pending", authenticate, authorize("PLATFORM_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const companies = await CompanyProfile.find({ verificationStatus: "PENDING_VERIFICATION" }).lean();
    res.json(companies);
  } catch (e) { next(e); }
});

router.patch("/admin/:id/verify", authenticate, authorize("PLATFORM_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const allowed = ["APPROVED", "REJECTED", "PENDING_VERIFICATION", "INFO_REQUESTED"];
    if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid status" });
    const profile = await CompanyProfile.findByIdAndUpdate(
      req.params.id,
      { verificationStatus: status, verificationNotes: notes },
      { new: true }
    );
    if (profile) {
      const { notify } = require("../services/notify");
      await notify(profile.userId, {
        title: "Verification update",
        message: `Your company verification status is now ${status}.`,
        category: "COMPANY_VERIFICATION",
        entityType: "CompanyProfile",
        entityId: profile._id,
      });
    }
    await audit(req, { action: "COMPANY_VERIFICATION_UPDATED", entityType: "CompanyProfile", entityId: req.params.id, after: { status, notes } });
    res.json(profile);
  } catch (e) { next(e); }
});

// ---- Subscription plans (public list) ----
router.get("/plans", async (req, res, next) => {
  try {
    const plans = await SubscriptionPlan.find({ active: true }).sort({ monthlyPrice: 1 });
    res.json(plans);
  } catch (e) { next(e); }
});

router.post("/plans", authenticate, authorize("PLATFORM_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const plan = await SubscriptionPlan.create(req.body);
    res.status(201).json(plan);
  } catch (e) { next(e); }
});

router.put("/plans/:id", authenticate, authorize("PLATFORM_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(plan);
  } catch (e) { next(e); }
});

// ---- Company subscription ----
router.post("/subscribe", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Create a company profile first" });
    if (profile.verificationStatus !== "APPROVED") return res.status(403).json({ message: "Company not verified" });
    const plan = await SubscriptionPlan.findById(req.body.planId);
    if (!plan || !plan.active) return res.status(400).json({ message: "Invalid plan" });
    const pending = await CompanySubscription.findOne({ companyId: profile._id, status: SUBSCRIPTION_STATUS.PENDING }).sort({ createdAt: -1 });
    if (pending) return res.status(409).json({ message: "You already have a pending subscription awaiting payment" });
    const sub = await CompanySubscription.create({
      companyId: profile._id,
      planId: plan._id,
      status: SUBSCRIPTION_STATUS.PENDING,
      planSnapshot: {
        name: plan.name,
        monthlyPrice: plan.monthlyPrice,
        currency: plan.currency,
        maxVacancies: plan.maxVacancies,
        durationDays: plan.durationDays,
      },
    });
    await audit(req, { action: "SUBSCRIPTION_REQUESTED", entityType: "CompanySubscription", entityId: sub._id, after: { planId: plan._id } });
    res.status(201).json(sub);
  } catch (e) { next(e); }
});

router.get("/subscription/me", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id }).lean();
    if (!profile) return res.status(404).json({ message: "Create a company profile first" });
    const subscription = await activeSubscription(profile._id);
    if (!subscription) return res.json(null);
    const plan = subscription.planId || subscription.planSnapshot || {};
    const now = Date.now();
    res.json({
      id: subscription._id.toString(),
      planId: subscription.planId ? subscription.planId.toString() : null,
      plan: {
        name: plan.name,
        price: plan.monthlyPrice,
        currency: plan.currency,
        maxVacancies: plan.maxVacancies,
        durationDays: plan.durationDays,
      },
      status: subscription.status,
      startDate: subscription.startDate,
      expiryDate: subscription.expiryDate,
      daysRemaining: subscription.expiryDate ? Math.ceil((new Date(subscription.expiryDate).getTime() - now) / (24 * 60 * 60 * 1000)) : null,
      vacanciesUsed: subscription.vacanciesUsed || 0,
      quota: quotaFor(subscription),
      suspensionReason: subscription.suspensionReason,
    });
  } catch (e) { next(e); }
});

router.get("/payments", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id }).lean();
    if (!profile) return res.status(404).json({ message: "Create a company profile first" });
    const payments = await Payment.find({ companyId: profile._id }).sort({ createdAt: -1 }).limit(100).lean();
    const { paymentDto } = require("../controllers/paymentAdminController");
    res.json(payments.map((p) => paymentDto({ ...p, companyId: { companyName: profile.companyName } })));
  } catch (e) { next(e); }
});

router.get("/verification-status", authenticate, authorize("COMPANY_SUPERVISOR"), async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id }).lean();
    if (!profile) return res.status(404).json({ message: "Create a company profile first" });
    const gate = await assertActiveSubscription(profile._id);
    res.json({
      verificationStatus: profile.verificationStatus,
      verifiedAt: profile.verifiedAt,
      verificationNotes: profile.verificationNotes,
      requestedInfo: profile.requestedInfo,
      subscription: gate.ok
        ? { active: true, ...quotaFor(gate.subscription) }
        : { active: false, reason: gate.reason, code: gate.code },
    });
  } catch (e) { next(e); }
});

module.exports = router;