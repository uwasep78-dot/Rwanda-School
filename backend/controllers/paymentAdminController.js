const mongoose = require("mongoose");
const CompanyProfile = require("../models/CompanyProfile");
const Internship = require("../models/Internship");
const FileAsset = require("../models/FileAsset");
const PaymentSetting = require("../models/PaymentSetting");
const { Payment, CompanySubscription, SubscriptionPlan, Notification } = require("../models/AllModels");
const { audit } = require("../services/audit");
const { notify } = require("../services/notify");
const { notifyEligibleStudents } = require("./internshipController");
const { quotaFor, quotaForId, snapshotMax } = require("../services/planAccess");
const { NOTIFICATION_CATEGORY, PAYMENT_STATUS, SUBSCRIPTION_STATUS } = require("../config/constants");
const { fileUrl } = require("../services/fileService");

function evidenceDto(payment) {
  return {
    screenshot: payment.evidence && payment.evidence.screenshotFileId
      ? {
          fileId: payment.evidence.screenshotFileId.toString(),
          url: `/api/files/${payment.evidence.screenshotFileId}`,
          downloadUrl: `/api/files/${payment.evidence.screenshotFileId}/download`,
        }
      : null,
    smsText: payment.evidence ? payment.evidence.smsText : null,
    smsFile:
      payment.evidence && payment.evidence.smsFileId
        ? {
            fileId: payment.evidence.smsFileId.toString(),
            url: `/api/files/${payment.evidence.smsFileId}`,
            downloadUrl: `/api/files/${payment.evidence.smsFileId}/download`,
          }
        : null,
    submittedAt: payment.evidence ? payment.evidence.submittedAt : null,
  };
}

function evidenceFiles(payment) {
  const ids = [];
  if (payment.evidence && payment.evidence.screenshotFileId) ids.push(payment.evidence.screenshotFileId.toString());
  if (payment.evidence && payment.evidence.smsFileId) ids.push(payment.evidence.smsFileId.toString());
  return ids;
}

function paymentDto(payment) {
  return {
    id: payment._id.toString(),
    companyId: payment.companyId ? payment.companyId.toString() : null,
    companyName: payment.companyId && payment.companyId.companyName ? payment.companyId.companyName : payment.companyId,
    subscriptionId: payment.subscriptionId ? payment.subscriptionId.toString() : null,
    internshipId: payment.internshipId ? payment.internshipId.toString() : null,
    planId: payment.planId ? payment.planId.toString() : null,
    purpose: payment.purpose,
    amount: payment.amount,
    currency: payment.currency,
    paymentMethod: payment.paymentMethod,
    payerPhone: payment.payerPhone,
    reference: payment.reference,
    transactionId: payment.transactionId,
    providerStatus: payment.providerStatus,
    status: payment.status,
    rejectionReason: payment.rejectionReason,
    reviewedBy: payment.reviewedBy ? payment.reviewedBy.toString() : null,
    reviewedAt: payment.reviewedAt,
    createdAt: payment.createdAt,
    evidence: evidenceDto(payment),
    internship: payment.internshipId && payment.internshipId.title
      ? { id: payment.internshipId._id.toString(), title: payment.internshipId.title, status: payment.internshipId.status }
      : null,
  };
}

async function activateSubscriptionForPayment(payment, admin, plan) {
  const now = new Date();
  let subscription = payment.subscriptionId ? await CompanySubscription.findById(payment.subscriptionId) : null;
  if (!subscription) {
    subscription = await CompanySubscription.findOne({ companyId: payment.companyId }).sort({ createdAt: -1 });
  }

  const durationDays = plan.durationDays || 30;
  const base = subscription && subscription.expiryDate && new Date(subscription.expiryDate) > now ? new Date(subscription.expiryDate) : now;
  const expiry = new Date(base.getTime() + durationDays * 24 * 60 * 60 * 1000);

  if (!subscription) {
    subscription = await CompanySubscription.create({
      companyId: payment.companyId,
      planId: plan._id,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      startDate: now,
      expiryDate: expiry,
      activatedAt: now,
      activatedBy: admin ? admin.id : undefined,
      vacanciesUsed: 0,
      planSnapshot: {
        name: plan.name,
        monthlyPrice: plan.monthlyPrice,
        currency: plan.currency,
        maxVacancies: plan.maxVacancies,
        durationDays: plan.durationDays,
      },
    });
  } else {
    subscription.planId = plan._id;
    subscription.status = SUBSCRIPTION_STATUS.ACTIVE;
    subscription.startDate = subscription.startDate || now;
    subscription.expiryDate = expiry;
    subscription.activatedAt = now;
    subscription.activatedBy = admin ? admin.id : undefined;
    subscription.suspensionReason = undefined;
    subscription.planSnapshot = {
      name: plan.name,
      monthlyPrice: plan.monthlyPrice,
      currency: plan.currency,
      maxVacancies: plan.maxVacancies,
      durationDays: plan.durationDays,
    };
    await subscription.save();
  }
  return { subscription, expiry };
}

const adminPayments = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== "ALL") filter.status = String(req.query.status).toUpperCase();
    if (req.query.companyId) filter.companyId = req.query.companyId;
    const payments = await Payment.find(filter)
      .populate("companyId", "companyName officialEmail")
      .populate("internshipId", "title status")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    res.json(payments.map(paymentDto));
  } catch (err) {
    next(err);
  }
};

const adminPaymentDetail = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate("companyId", "companyName officialEmail phone")
      .populate("internshipId", "title status companyName")
      .lean();
    if (!payment) return res.status(404).json({ message: "Payment not found" });

    const duplicateRefs = payment.reference
      ? await Payment.find({ reference: payment.reference, _id: { $ne: payment._id } }).select("_id createdAt").lean()
      : [];

    const reusedEvidenceIds = await (async () => {
      const ids = evidenceFiles(payment);
      if (!ids.length) return [];
      const docs = await Payment.find({
        $or: [
          ...(payment.evidence?.screenshotFileId ? [{ "evidence.screenshotFileId": payment.evidence.screenshotFileId }] : []),
          ...(payment.evidence?.smsFileId ? [{ "evidence.smsFileId": payment.evidence.smsFileId }] : []),
        ],
      })
        .select("evidence")
        .lean();
      const seen = new Map();
      for (const doc of docs) {
        for (const id of evidenceFiles(doc)) seen.set(id, (seen.get(id) || 0) + 1);
      }
      return ids.filter((id) => (seen.get(id) || 0) > 1);
    })();

    const plan = payment.planId
      ? await SubscriptionPlan.findById(payment.planId).lean()
      : await SubscriptionPlan.findOne({ active: true }).sort({ monthlyPrice: 1 }).lean();

    res.json({
      ...paymentDto(payment),
      plan: plan ? { id: plan._id.toString(), name: plan.name, price: plan.monthlyPrice, currency: plan.currency, maxVacancies: plan.maxVacancies, durationDays: plan.durationDays } : null,
      duplicateReferences: duplicateRefs.map((d) => ({ id: d._id.toString(), createdAt: d.createdAt })),
      reusedEvidence: reusedEvidenceIds,
      company: payment.companyId
        ? {
            id: payment.companyId._id.toString(),
            companyName: payment.companyId.companyName,
            officialEmail: payment.companyId.officialEmail,
            phone: payment.companyId.phone,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

const adminPaymentDecide = async (req, res, next) => {
  try {
    const { decision, rejectionReason } = req.body;
    const allowed = [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.REJECTED, PAYMENT_STATUS.UNDER_REVIEW];
    if (!allowed.includes(decision)) return res.status(400).json({ message: "Invalid decision" });
    if (decision === PAYMENT_STATUS.REJECTED && !String(rejectionReason || "").trim()) {
      return res.status(400).json({ message: "A rejection reason is required" });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    if (payment.status === PAYMENT_STATUS.APPROVED && decision !== PAYMENT_STATUS.APPROVED) {
      return res.status(409).json({ message: "An approved payment cannot be changed. Suspend the subscription instead." });
    }
    if (payment.status === PAYMENT_STATUS.REJECTED && decision === PAYMENT_STATUS.REJECTED) {
      return res.status(409).json({ message: "This payment is already rejected" });
    }

    const before = { status: payment.status };
    payment.status = decision;
    payment.reviewedBy = req.user.id;
    payment.reviewedAt = new Date();
    if (decision === PAYMENT_STATUS.REJECTED) payment.rejectionReason = rejectionReason;
    else payment.rejectionReason = undefined;
    await payment.save();

    const company = await CompanyProfile.findById(payment.companyId);
    const internship = payment.internshipId ? await Internship.findById(payment.internshipId) : null;

    if (decision === PAYMENT_STATUS.APPROVED) {
      let plan = payment.planId ? await SubscriptionPlan.findById(payment.planId) : null;
      if (!plan && company) {
        const latest = await CompanySubscription.findOne({ companyId: company._id }).sort({ createdAt: -1 }).lean();
        if (latest && latest.planId) plan = await SubscriptionPlan.findById(latest.planId);
      }
      if (!plan) plan = await SubscriptionPlan.findOne({ active: true }).sort({ monthlyPrice: 1 });

      const { subscription, expiry } = await activateSubscriptionForPayment(payment, req.user, plan);
      payment.subscriptionId = subscription._id;
      payment.planId = plan._id;
      await payment.save();

      if (internship && internship.status !== "APPROVED") {
        const quota = await quotaForId({ planId: plan, vacanciesUsed: subscription.vacanciesUsed || 0 });
        const blockingPayment = await Payment.findOne({
          internshipId: internship._id,
          status: PAYMENT_STATUS.PENDING,
        }).lean();
        if (blockingPayment) {
          payment.status = PAYMENT_STATUS.PENDING;
          await payment.save();
          return res.status(409).json({
            message: "Another pending payment for this vacancy must be approved or rejected first",
            code: "ANOTHER_PENDING_PAYMENT",
            pendingPaymentId: blockingPayment._id.toString(),
          });
        }
        if (quota.remaining <= 0) {
          return res.status(409).json({ message: "Subscription quota is exhausted; upgrade the plan before approving this vacancy" });
        }
        internship.status = "APPROVED";
        internship.approvedBy = req.user.id;
        internship.approvedAt = new Date();
        internship.publishedAt = new Date();
        internship.adminNotes = req.body.notes || internship.adminNotes;
        subscription.vacanciesUsed = quota.used + 1;
        await internship.save();
        await subscription.save();

        await notify(company.userId, {
          category: NOTIFICATION_CATEGORY.VACANCY_APPROVED,
          title: "Vacancy approved and published",
          message: `"${internship.title}" is now visible to verified students.`,
          entityType: "Internship",
          entityId: internship._id,
        });

        // Notify eligible students whose trade matches this vacancy.
        await notifyEligibleStudents(internship);
      }

      await notify(company.userId, {
        category: NOTIFICATION_CATEGORY.PAYMENT_APPROVED,
        title: "Payment approved",
        message: `Your payment ${payment.reference} was approved. Subscription active until ${expiry.toISOString().slice(0, 10)}.`,
        entityType: "Payment",
        entityId: payment._id,
      });
    } else if (decision === PAYMENT_STATUS.REJECTED) {
      if (internship && internship.status === "PENDING_APPROVAL") {
        internship.status = "REJECTED";
        internship.rejectionReason = rejectionReason;
        internship.adminNotes = rejectionReason;
        await internship.save();

        await notify(company.userId, {
          category: NOTIFICATION_CATEGORY.VACANCY_REJECTED,
          title: "Vacancy payment rejected",
          message: `Payment ${payment.reference} for "${internship.title}" was rejected. Reason: ${rejectionReason}`,
          entityType: "Internship",
          entityId: internship._id,
        });
      }
      await notify(company.userId, {
        category: NOTIFICATION_CATEGORY.PAYMENT_REJECTED,
        title: "Payment rejected",
        message: `Your payment ${payment.reference} was rejected. Reason: ${rejectionReason}`,
        entityType: "Payment",
        entityId: payment._id,
      });
    } else if (decision === PAYMENT_STATUS.UNDER_REVIEW) {
      await notify(company.userId, {
        category: NOTIFICATION_CATEGORY.PAYMENT_SUBMITTED,
        title: "Payment under review",
        message: `Your payment ${payment.reference} is being reviewed by the platform team.`,
        entityType: "Payment",
        entityId: payment._id,
      });
    }

    await audit(req, {
      action: `PAYMENT_${decision}`,
      entityType: "Payment",
      entityId: payment._id,
      before,
      after: { status: payment.status },
      reason: rejectionReason,
    });

    res.json(paymentDto(payment));
  } catch (err) {
    next(err);
  }
};

const adminSubscriptions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== "ALL") filter.status = String(req.query.status).toUpperCase();
    const subs = await CompanySubscription.find(filter)
      .populate("companyId", "companyName officialEmail verificationStatus")
      .populate("planId", "name monthlyPrice currency maxVacancies durationDays")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    const now = Date.now();
    res.json(
      subs.map((s) => {
        const plan = s.planId || s.planSnapshot || {};
        const daysRemaining = s.expiryDate ? Math.ceil((new Date(s.expiryDate).getTime() - now) / (24 * 60 * 60 * 1000)) : null;
        return {
          id: s._id.toString(),
          companyId: s.companyId ? s.companyId._id.toString() : null,
          companyName: s.companyId ? s.companyId.companyName : null,
          officialEmail: s.companyId ? s.companyId.officialEmail : null,
          plan: { id: s.planId ? s.planId._id.toString() : null, name: plan.name, price: plan.monthlyPrice, maxVacancies: plan.maxVacancies, durationDays: plan.durationDays },
          status: s.status,
          startDate: s.startDate,
          expiryDate: s.expiryDate,
          daysRemaining: s.status === SUBSCRIPTION_STATUS.ACTIVE ? daysRemaining : null,
          vacanciesUsed: s.vacanciesUsed || 0,
          maxVacancies: plan.maxVacancies || 0,
          suspensionReason: s.suspensionReason,
          createdAt: s.createdAt,
        };
      })
    );
  } catch (err) {
    next(err);
  }
};

const adminSubscriptionAction = async (req, res, next) => {
  try {
    const { action, reason } = req.body;
    const allowed = ["SUSPEND", "REACTIVATE", "EXPIRE", "CANCEL"];
    if (!allowed.includes(action)) return res.status(400).json({ message: "Invalid action" });

    const subscription = await CompanySubscription.findById(req.params.id);
    if (!subscription) return res.status(404).json({ message: "Subscription not found" });
    const before = { status: subscription.status };

    if (action === "SUSPEND") {
      if (subscription.status !== SUBSCRIPTION_STATUS.ACTIVE) return res.status(409).json({ message: "Only active subscriptions can be suspended" });
      if (!String(reason || "").trim()) return res.status(400).json({ message: "A reason is required to suspend" });
      subscription.status = SUBSCRIPTION_STATUS.SUSPENDED;
      subscription.suspensionReason = reason;
    } else if (action === "REACTIVATE") {
      if (subscription.status !== SUBSCRIPTION_STATUS.SUSPENDED) return res.status(409).json({ message: "Only suspended subscriptions can be reactivated" });
      subscription.status = SUBSCRIPTION_STATUS.ACTIVE;
      subscription.suspensionReason = undefined;
    } else if (action === "EXPIRE") {
      subscription.status = SUBSCRIPTION_STATUS.EXPIRED;
      subscription.expiryDate = new Date();
    } else {
      subscription.status = SUBSCRIPTION_STATUS.CANCELLED;
    }
    await subscription.save();

    await audit(req, {
      action: `SUBSCRIPTION_${action}`,
      entityType: "CompanySubscription",
      entityId: subscription._id,
      before,
      after: { status: subscription.status },
      reason,
    });

    const company = await CompanyProfile.findById(subscription.companyId).select("userId companyName").lean();
    if (company) {
      await notify(company.userId, {
        category: NOTIFICATION_CATEGORY.PAYMENT_SUBMITTED,
        title: `Subscription ${action.toLowerCase()}`,
        message:
          action === "SUSPEND"
            ? `Your subscription was suspended. Reason: ${reason}`
            : action === "REACTIVATE"
            ? "Your subscription was reactivated and you can publish vacancies again."
            : action === "EXPIRE"
            ? "Your subscription is now expired. Renew it to publish vacancies."
            : "Your subscription was cancelled.",
        entityType: "CompanySubscription",
        entityId: subscription._id,
      });
    }

    res.json({ id: subscription._id.toString(), status: subscription.status });
  } catch (err) {
    next(err);
  }
};

const adminApproveInternship = async (req, res, next) => {
  try {
    const internship = await Internship.findById(req.params.id);
    if (!internship) return res.status(404).json({ message: "Internship not found" });

    const { status, notes } = req.body;
    const allowed = ["APPROVED", "REJECTED", "CLOSED"];
    if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid status" });

    if (status === "APPROVED" && internship.status === "PENDING_PAYMENT") {
      return res.status(409).json({ message: "Payment evidence must be submitted and approved before this vacancy can be published" });
    }

    const before = { status: internship.status };
    internship.status = status;
    internship.adminNotes = notes;
    if (status === "REJECTED") internship.rejectionReason = notes;
    if (status === "APPROVED") {
      internship.approvedBy = req.user.id;
      internship.approvedAt = new Date();
      internship.publishedAt = new Date();
    }
    await internship.save();

    if (status === "APPROVED" && internship.paymentId) {
      const payment = await Payment.findById(internship.paymentId);
      if (payment && payment.status !== PAYMENT_STATUS.APPROVED) {
        payment.status = PAYMENT_STATUS.APPROVED;
        payment.reviewedBy = req.user.id;
        payment.reviewedAt = new Date();
        await payment.save();
      }
    }

    const profile = await CompanyProfile.findOne({ officialEmail: internship.companySupervisorEmail });
    if (profile) {
      await notify(profile.userId, {
        category: status === "APPROVED" ? NOTIFICATION_CATEGORY.VACANCY_APPROVED : NOTIFICATION_CATEGORY.VACANCY_REJECTED,
        title: `Vacancy ${status.toLowerCase()}`,
        message: `Your internship "${internship.title}" has been ${status.toLowerCase()}.${notes ? ` Note: ${notes}` : ""}`,
        entityType: "Internship",
        entityId: internship._id,
      });
    }

    // Notify eligible students when a vacancy is approved and published.
    if (status === "APPROVED") {
      await notifyEligibleStudents(internship);
    }

    await audit(req, {
      action: `VACANCY_${status}`,
      entityType: "Internship",
      entityId: internship._id,
      before,
      after: { status: internship.status },
      reason: notes,
    });

    res.json({ id: internship._id.toString(), status: internship.status });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  adminPayments,
  adminPaymentDetail,
  adminPaymentDecide,
  adminSubscriptions,
  adminSubscriptionAction,
  adminApproveInternship,
  paymentDto,
  activateSubscriptionForPayment,
};