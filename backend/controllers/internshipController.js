const { body } = require("express-validator");
const mongoose = require("mongoose");
const Internship = require("../models/Internship");
const District = require("../models/District");
const CompanyProfile = require("../models/CompanyProfile");
const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");
const FileAsset = require("../models/FileAsset");
const PaymentSetting = require("../models/PaymentSetting");
const { Payment, CompanySubscription, SubscriptionPlan, Notification } = require("../models/AllModels");
const { audit } = require("../services/audit");
const { notify, notifyAdmins } = require("../services/notify");
const { assertCanPublish, quotaFor } = require("../services/planAccess");
const { NOTIFICATION_CATEGORY, PAYMENT_STATUS } = require("../config/constants");
const { HttpError, fileUrl } = require("../services/fileService");

// Trade name normalization for matching (handles legacy/alternative names)
const TRADE_ALIASES = {
  "hospitality & tourism": ["hospitality", "tourism", "culinary arts", "food and beverage services", "room division management"],
  "hospitality": ["tourism", "culinary arts", "food and beverage services", "room division management"],
  "tourism": ["hospitality", "travel and tourism"],
  "travel and tourism": ["tourism", "hospitality"],
  "culinary arts": ["hospitality", "food and beverage services"],
  "food and beverage services": ["hospitality", "culinary arts"],
  "room division management": ["hospitality"],
  "software development": ["computer systems and architecture", "computer systems and networks", "networking", "computer application"],
  "computer systems and architecture": ["software development", "computer systems and networks"],
  "computer systems and networks": ["software development", "computer systems and architecture", "networking"],
  "networking": ["software development", "computer systems and networks"],
  "electrical technology": ["domestic electricity", "industrial electricity", "electronics"],
  "electronics": ["electrical technology", "electronic services"],
  "automotive technology": ["automobile engine technology", "automobile body work technology"],
  "construction": ["building technology", "masonry", "carpentry", "civil construction"],
  "welding and metal fabrication": ["production and manufacturing technology"],
  "accounting": ["business services", "secretarial and office management"],
};

function normalizeTrade(name) {
  return String(name || "").trim().toLowerCase();
}

function getRelatedTrades(trade) {
  const norm = normalizeTrade(trade);
  const aliases = TRADE_ALIASES[norm] || [];
  return [norm, ...aliases.map(normalizeTrade)];
}

function buildTradeRegexConditions(tradeList) {
  // Build case-insensitive regex conditions for trade matching
  if (!tradeList || tradeList.length === 0) return [];
  return tradeList.map((t) => ({ $regex: `^${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }));
}

function buildTradeOrConditions(tradeList) {
  // Build top-level $or conditions for both trade and targetTrades fields
  if (!tradeList || tradeList.length === 0) return [];
  const regexConditions = tradeList.map((t) => ({ $regex: `^${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }));
  const conditions = [];
  for (const regex of regexConditions) {
    conditions.push({ trade: regex });
    conditions.push({ targetTrades: regex });
  }
  return conditions;
}

function buildStudentTradeQuery(tradeList) {
  // Build a case-insensitive $or query for StudentProfile.trade field
  if (!tradeList || tradeList.length === 0) return {};
  const conditions = tradeList.map((t) => ({ trade: { $regex: `^${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }));
  return { $or: conditions };
}

// Notify all verified students whose trade matches the vacancy (or is in targetTrades).
async function notifyEligibleStudents(internship) {
  try {
    const tradeSet = new Set([internship.trade, ...(internship.targetTrades || [])].filter(Boolean));
    if (tradeSet.size === 0) return 0;
    // Expand trade set with aliases to notify students with related trades
    const expandedTradeSet = new Set();
    for (const t of tradeSet) {
      const related = getRelatedTrades(t);
      for (const r of related) expandedTradeSet.add(r);
    }
    const tradeQuery = buildStudentTradeQuery([...expandedTradeSet]);
    const profiles = await StudentProfile.find({
      ...tradeQuery,
      verificationStatus: "APPROVED",
    }).select("userId").lean();
    let sent = 0;
    for (const p of profiles) {
      if (!p.userId) continue;
      await notify(p.userId, {
        category: NOTIFICATION_CATEGORY.GENERAL,
        title: "New internship matching your trade",
        message: `A new "${internship.trade}" internship at ${internship.companyName} is now open: "${internship.title}".`,
        entityType: "Internship",
        entityId: internship._id,
        meta: { trade: internship.trade },
      });
      sent += 1;
    }
    return sent;
  } catch (err) {
    console.error("notifyEligibleStudents failed:", err.message);
    return 0;
  }
}

const createValidation = [
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("description").trim().notEmpty().withMessage("Description is required"),
  body("programme").trim().notEmpty().withMessage("Programme is required"),
  body("location").trim().notEmpty().withMessage("Location is required"),
  body("trade").trim().notEmpty().withMessage("Trade is required"),
  body("vacancies").isInt({ min: 1 }).withMessage("At least 1 vacancy required"),
  body("deadline").optional({ values: "falsy" }).isISO8601().withMessage("Invalid deadline date"),
  body("duration").optional({ values: "falsy" }).isString(),
  body("requiredQualifications").optional({ values: "falsy" }).isString(),
  body("additionalRequirements").optional({ values: "falsy" }).isString(),
];

const toResponse = (i) => ({
  id: i._id.toString(),
  title: i.title,
  companyName: i.companyName,
  description: i.description,
  programme: i.programme,
  location: i.location,
  sector: i.sector,
  district: i.district,
  requirements: i.requirements,
  skills: i.skills || [],
  trade: i.trade,
  targetTrades: i.targetTrades || [],
  targetEducationLevels: i.targetEducationLevels || [],
  minEducationLevel: i.minEducationLevel,
  duration: i.duration,
  requiredQualifications: i.requiredQualifications,
  additionalRequirements: i.additionalRequirements,
  vacancies: i.vacancies,
  filledVacancies: i.filledVacancies,
  deadline: i.deadline,
  status: i.status,
  adminNotes: i.adminNotes,
  rejectionReason: i.rejectionReason,
  companySupervisorEmail: i.companySupervisorEmail,
  companyId: i.companyId ? i.companyId.toString() : null,
  logoFileId: i.logoFileId ? i.logoFileId.toString() : null,
  publishedAt: i.publishedAt,
  createdAt: i.createdAt ? i.createdAt.toISOString() : null,
});

const list = async (req, res, next) => {
  try {
    const filter = { status: "APPROVED" };
    if (req.query.sector) filter.sector = req.query.sector;
    if (req.query.province) {
      const provinceDistricts = await District.find({ provinceName: req.query.province, active: true })
        .distinct("name");
      filter.district = req.query.district
        ? (provinceDistricts.includes(req.query.district) ? req.query.district : { $in: [] })
        : { $in: provinceDistricts };
    } else if (req.query.district) {
      filter.district = req.query.district;
    }
    if (req.query.trade) filter.trade = req.query.trade;
    if (req.query.company) filter.companyName = new RegExp(req.query.company, "i");
    if (req.query.q) {
      const searchRegex = new RegExp(req.query.q, "i");
      filter.$or = [
        { title: searchRegex },
        { companyName: searchRegex },
        { description: searchRegex },
        { programme: searchRegex },
        { location: searchRegex },
        { trade: searchRegex },
      ];
    }
    if (req.query.mine === "1" && req.user && req.user.role === "COMPANY_SUPERVISOR") filter.companySupervisorEmail = req.user.email;

    if (req.user && req.user.role === "STUDENT") {
      const profile = await StudentProfile.findOne({ userId: req.user.id }).select("trade educationLevel").lean();
      if (profile && profile.trade) {
        // Match by the vacancy's trade (required field) OR the company's targetTrades list.
        // Use trade aliases to handle legacy/alternative trade names (e.g., "Hospitality & Tourism" -> "Tourism", "Hospitality").
        const relatedTrades = getRelatedTrades(profile.trade);
        const tradeOrConditions = buildTradeOrConditions(relatedTrades);
        if (tradeOrConditions.length > 0) {
          filter.$or = tradeOrConditions;
        }
        if (profile.educationLevel) {
          filter.$and = filter.$and || [];
          filter.$and.push({
            $or: [
              { targetEducationLevels: { $size: 0 } },
              { targetEducationLevels: { $exists: false } },
              { targetEducationLevels: profile.educationLevel },
            ],
          });
        }
      }
    }

    const internships = await Internship.find(filter).sort({ createdAt: -1 }).limit(300);
    const districtNames = [...new Set(internships.map((item) => item.district).filter(Boolean))];
    const districtDocs = districtNames.length
      ? await District.find({ name: { $in: districtNames } }).select("name provinceName").lean()
      : [];
    const provinceByDistrict = new Map(districtDocs.map((item) => [item.name, item.provinceName]));
    res.json(internships.map((item) => ({
      ...toResponse(item),
      province: provinceByDistrict.get(item.district) || null,
    })));
  } catch (err) {
    next(err);
  }
};

const get = async (req, res, next) => {
  try {
    const internship = await Internship.findOne({ _id: req.params.id, status: "APPROVED" });
    if (!internship) return res.status(404).json({ message: "Opportunity not found" });
    res.json(toResponse(internship));
  } catch (err) {
    next(err);
  }
};

const mine = async (req, res, next) => {
  try {
    const internships = await Internship.find({ companySupervisorEmail: req.user.email }).sort({ createdAt: -1 });
    res.json(internships.map(toResponse));
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(403).json({ message: "Create a company profile first" });

    const gate = await assertCanPublish(profile);
    if (!gate.ok) return res.status(403).json({ message: gate.reason, code: gate.code });

    const { title, description, programme, location, trade, vacancies, deadline, sector, district, requirements, requiredQualifications, skills, additionalRequirements, duration, targetTrades, targetEducationLevels, minEducationLevel, companyName } = req.body;

    if (deadline && new Date(deadline).getTime() <= Date.now()) {
      return res.status(400).json({ message: "Application deadline must be in the future" });
    }

    const internship = await Internship.create({
      companySupervisorEmail: req.user.email,
      companyId: profile._id,
      logoFileId: profile.logoFileId,
      title,
      companyName: companyName || profile.companyName,
      description,
      programme,
      location,
      trade,
      vacancies,
      deadline: deadline ? new Date(deadline) : undefined,
      sector,
      district,
      requirements,
      requiredQualifications,
      skills: Array.isArray(skills) ? skills : [],
      additionalRequirements,
      duration,
      targetTrades: Array.isArray(targetTrades) ? targetTrades : [],
      targetEducationLevels: Array.isArray(targetEducationLevels) ? targetEducationLevels : [],
      minEducationLevel: minEducationLevel || undefined,
      status: "PENDING_PAYMENT",
    });

    await audit(req, {
      action: "VACANCY_CREATED",
      entityType: "Internship",
      entityId: internship._id,
      after: { title: internship.title, trade: internship.trade, vacancies: internship.vacancies },
    });

    res.status(201).json(toResponse(internship));
  } catch (err) {
    next(err);
  }
};

async function resolveEvidenceFile(fileId, user, category) {
  if (!fileId) return null;
  const asset = await FileAsset.findById(fileId);
  if (!asset) throw new HttpError(400, "Uploaded evidence not found");
  if (String(asset.ownerId) !== String(user.id)) throw new HttpError(403, "Uploaded evidence belongs to another account");
  if (!["document", "payment_screenshot", "payment_sms"].includes(asset.category)) {
    throw new HttpError(400, "Evidence must be uploaded as a document");
  }
  return asset;
}

const submitPayment = async (req, res, next) => {
  try {
    const internship = await Internship.findById(req.params.id);
    if (!internship) return res.status(404).json({ message: "Internship not found" });
    if (internship.companySupervisorEmail !== req.user.email) return res.status(403).json({ message: "Forbidden" });
    if (!["PENDING_PAYMENT", "REJECTED"].includes(internship.status)) {
      return res.status(400).json({ message: "Invalid status for payment" });
    }

    const profile = await CompanyProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(403).json({ message: "Company profile not found" });
    if (profile.verificationStatus !== "APPROVED") return res.status(403).json({ message: "Company not verified" });

    const screenshotFileId = req.body.screenshotFileId || req.body.proofFileId;
    const smsFileId = req.body.smsFileId;
    const smsText = String(req.body.smsText || "").trim();
    const reference = String(req.body.reference || req.body.transactionId || "").trim();
    const payerPhone = String(req.body.payerPhone || "").trim();

    if (!screenshotFileId) return res.status(400).json({ message: "Mobile Money payment confirmation screenshot is required" });
    if (!smsText && !smsFileId) return res.status(400).json({ message: "Provide the MTN confirmation SMS text or a screenshot of it" });
    if (smsText && smsText.length < 15) return res.status(400).json({ message: "SMS text is too short to be a valid MTN confirmation" });
    if (!reference) return res.status(400).json({ message: "Transaction reference is required" });
    if (reference.length < 4) return res.status(400).json({ message: "Transaction reference is too short" });

    const screenshot = await resolveEvidenceFile(screenshotFileId, req.user, "payment_screenshot");
    const smsAsset = smsFileId ? await resolveEvidenceFile(smsFileId, req.user, "payment_sms") : null;

    const duplicate = await Payment.findOne({ reference });
    if (duplicate) {
      return res.status(409).json({
        message: "This MTN transaction reference has already been used",
        code: "DUPLICATE_REFERENCE",
        existingPaymentId: duplicate._id.toString(),
      });
    }

    const setting = await PaymentSetting.getSingleton();
    const amount = req.body.amount !== undefined ? Number(req.body.amount) : 10000;

    const payment = await Payment.create({
      companyId: profile._id,
      internshipId: internship._id,
      purpose: "VACANCY",
      amount,
      currency: req.body.currency || setting.currency || "RWF",
      paymentMethod: "MTN_MOMO",
      payerPhone: payerPhone || undefined,
      reference,
      evidence: {
        screenshotFileId: screenshot._id,
        smsText: smsText || undefined,
        smsFileId: smsAsset ? smsAsset._id : undefined,
        submittedAt: new Date(),
      },
      providerStatus: "NOT_VERIFIED",
      status: PAYMENT_STATUS.PENDING,
    });

    internship.status = "PENDING_APPROVAL";
    internship.paymentId = payment._id;
    await internship.save();

    await audit(req, {
      action: "VACANCY_PAYMENT_SUBMITTED",
      entityType: "Payment",
      entityId: payment._id,
      after: { reference, amount, internshipId: internship._id },
    });

    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.PAYMENT_SUBMITTED,
      title: "New MTN payment submitted",
      message: `${profile.companyName} submitted payment ${reference} (${amount} RWF) for "${internship.title}".`,
      entityType: "Payment",
      entityId: payment._id,
    });

    res.status(201).json({ payment: { id: payment._id.toString(), ...payment.toObject() }, internship: toResponse(internship) });
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: "This MTN transaction reference has already been used" });
    next(err);
  }
};

const close = async (req, res, next) => {
  try {
    const internship = await Internship.findById(req.params.id);
    if (!internship) return res.status(404).json({ message: "Internship not found" });
    if (internship.companySupervisorEmail !== req.user.email) return res.status(403).json({ message: "Forbidden" });

    internship.status = "CLOSED";
    await internship.save();
    await audit(req, { action: "VACANCY_CLOSED", entityType: "Internship", entityId: internship._id });
    res.json(toResponse(internship));
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const internship = await Internship.findById(req.params.id);
    if (!internship) return res.status(404).json({ message: "Internship not found" });
    if (internship.companySupervisorEmail !== req.user.email) return res.status(403).json({ message: "Forbidden" });

    // Only allow editing before approval (pending payment / pending approval / rejected).
    if (!["PENDING_PAYMENT", "PENDING_APPROVAL", "REJECTED"].includes(internship.status)) {
      return res.status(409).json({ message: "Cannot edit an approved, closed or published vacancy. Close it and create a new one instead." });
    }

    const allowed = ["title", "description", "programme", "location", "trade", "vacancies", "deadline", "sector", "district", "requirements", "requiredQualifications", "skills", "additionalRequirements", "duration", "targetTrades", "targetEducationLevels", "minEducationLevel"];
    const patch = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === "vacancies") patch.vacancies = Math.max(1, Number(req.body.vacancies) || 1);
        else if (key === "deadline") patch.deadline = req.body.deadline ? new Date(req.body.deadline) : undefined;
        else if (key === "skills" || key === "targetTrades" || key === "targetEducationLevels") patch[key] = Array.isArray(req.body[key]) ? req.body[key] : [];
        else patch[key] = req.body[key];
      }
    }
    if (patch.deadline && new Date(patch.deadline).getTime() <= Date.now()) {
      return res.status(400).json({ message: "Application deadline must be in the future" });
    }

    Object.assign(internship, patch);
    await internship.save();

    await audit(req, {
      action: "VACANCY_UPDATED",
      entityType: "Internship",
      entityId: internship._id,
      after: patch,
    });

    res.json(toResponse(internship));
  } catch (err) {
    next(err);
  }
};

module.exports = { createValidation, list, get, mine, create, update, submitPayment, close, toResponse, notifyEligibleStudents };