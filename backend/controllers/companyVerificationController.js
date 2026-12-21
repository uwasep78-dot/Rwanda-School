const CompanyProfile = require("../models/CompanyProfile");
const CompanyVerification = require("../models/CompanyVerification");
const User = require("../models/User");
const FileAsset = require("../models/FileAsset");
const { audit } = require("../services/audit");
const { notify, notifyAdmins } = require("../services/notify");
const { NOTIFICATION_CATEGORY, COMPANY_VERIFICATION_STATUS } = require("../config/constants");
const { fileUrl } = require("../services/fileService");
const { assertOwnedFile } = require("./authController");

const SNAPSHOT_FIELDS = [
  "companyName",
  "officialEmail",
  "phone",
  "address",
  "district",
  "sector",
  "description",
  "website",
  "businessRegistrationNumber",
  "supportedTrades",
  "contactPerson",
  "contactPosition",
];

function snapshotFrom(profile) {
  const snapshot = {};
  for (const f of SNAPSHOT_FIELDS) snapshot[f] = profile[f];
  return snapshot;
}

function serialise(v) {
  if (!v) return null;
  return {
    id: v._id.toString(),
    companyId: v.companyId ? v.companyId.toString() : null,
    userId: v.userId ? v.userId.toString() : null,
    status: v.status,
    submittedAt: v.submittedAt,
    reviewedAt: v.reviewedAt,
    decisionNotes: v.decisionNotes,
    requestedInfo: v.requestedInfo,
    snapshot: v.snapshot,
    logo: v.logoFileId ? { fileId: v.logoFileId.toString(), url: `/api/files/${v.logoFileId}` } : null,
    registrationDocument: v.registrationDocumentFileId
      ? { fileId: v.registrationDocumentFileId.toString(), url: `/api/files/${v.registrationDocumentFileId}` }
      : null,
    history: v.history,
    createdAt: v.createdAt,
  };
}

async function findLatest(companyId) {
  return CompanyVerification.findOne({ companyId }).sort({ createdAt: -1 });
}

const companyMe = async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Company profile not found" });
    const verification = await findLatest(profile._id);
    let logo = null;
    let registrationDocument = null;
    if (profile.logoFileId) {
      const asset = await FileAsset.findById(profile.logoFileId).lean();
      if (asset) logo = { fileId: asset._id.toString(), name: asset.originalName, mimeType: asset.mimeType, url: fileUrl(asset) };
    }
    if (profile.registrationDocumentFileId) {
      const asset = await FileAsset.findById(profile.registrationDocumentFileId).lean();
      if (asset) {
        registrationDocument = {
          fileId: asset._id.toString(),
          name: asset.originalName,
          mimeType: asset.mimeType,
          size: asset.size,
          url: fileUrl(asset),
          downloadUrl: `/api/files/${asset._id}/download`,
        };
      }
    }
    res.json({
      profile: {
        id: profile._id.toString(),
        companyName: profile.companyName,
        officialEmail: profile.officialEmail,
        phone: profile.phone,
        address: profile.address,
        district: profile.district,
        sector: profile.sector,
        description: profile.description,
        website: profile.website,
        businessRegistrationNumber: profile.businessRegistrationNumber,
        supportedTrades: profile.supportedTrades,
        contactPerson: profile.contactPerson,
        contactPosition: profile.contactPosition,
        verificationStatus: profile.verificationStatus,
        verificationNotes: profile.verificationNotes,
        requestedInfo: profile.requestedInfo,
        verifiedAt: profile.verifiedAt,
        logo,
        registrationDocument,
      },
      verification: serialise(verification),
    });
  } catch (err) {
    next(err);
  }
};

const companyResubmit = async (req, res, next) => {
  try {
    const profile = await CompanyProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Company profile not found" });

    const { logoFileId, registrationDocumentFileId, businessRegistrationNumber, address, district, sector, description, website, contactPerson, contactPosition, supportedTrades, phone } = req.body;

    const logo = await assertOwnedFile(logoFileId || profile.logoFileId, req.user.id, "logo");
    profile.logoFileId = logo._id;
    profile.logoUrl = fileUrl(logo);

    const certificate = await assertOwnedFile(registrationDocumentFileId || profile.registrationDocumentFileId, req.user.id, "company_registration");
    profile.registrationDocumentFileId = certificate._id;

    if (businessRegistrationNumber) profile.businessRegistrationNumber = businessRegistrationNumber;
    if (address !== undefined) profile.address = address;
    if (district !== undefined) profile.district = district;
    if (sector !== undefined) profile.sector = sector;
    if (description !== undefined) profile.description = description;
    if (website !== undefined) profile.website = website;
    if (contactPerson !== undefined) profile.contactPerson = contactPerson;
    if (contactPosition !== undefined) profile.contactPosition = contactPosition;
    if (phone !== undefined) profile.phone = phone;
    if (Array.isArray(supportedTrades)) profile.supportedTrades = supportedTrades;

    profile.verificationStatus = COMPANY_VERIFICATION_STATUS.PENDING;
    profile.verificationNotes = undefined;
    profile.requestedInfo = undefined;
    await profile.save();

    let verification = await findLatest(profile._id);
    if (!verification) verification = new CompanyVerification({ companyId: profile._id, userId: profile.userId });
    verification.logoFileId = logo._id;
    verification.registrationDocumentFileId = certificate._id;
    verification.snapshot = snapshotFrom(profile);
    verification.status = COMPANY_VERIFICATION_STATUS.PENDING;
    verification.submittedAt = new Date();
    verification.reviewedAt = undefined;
    verification.decisionNotes = undefined;
    verification.requestedInfo = undefined;
    verification.history = verification.history || [];
    verification.history.push({ status: COMPANY_VERIFICATION_STATUS.PENDING, notes: "Resubmitted for review", at: new Date() });
    await verification.save();

    await audit(req, {
      action: "COMPANY_VERIFICATION_RESUBMITTED",
      entityType: "CompanyVerification",
      entityId: verification._id,
      after: { status: COMPANY_VERIFICATION_STATUS.PENDING },
    });

    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.COMPANY_VERIFICATION,
      title: "Company resubmitted verification",
      message: `${profile.companyName} resubmitted verification documents.`,
      entityType: "CompanyVerification",
      entityId: verification._id,
    });

    res.json(serialise(verification));
  } catch (err) {
    next(err);
  }
};

const adminList = async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const filter = {};
    if (status && status !== "ALL") filter.status = String(status).toUpperCase();
    if (q && String(q).trim()) {
      const escaped = String(q).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = new RegExp(escaped, "i");
      filter.$or = ["snapshot.companyName", "snapshot.officialEmail", "snapshot.businessRegistrationNumber", "snapshot.district", "snapshot.sector"].map((field) => ({ [field]: match }));
    }
    const rows = await CompanyVerification.find(filter)
      .populate("companyId")
      .populate("userId", "fullName email phone role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    res.json(rows.map((v) => ({
      ...serialise(v),
      company: v.companyId ? {
        id: v.companyId._id.toString(), companyName: v.companyId.companyName, officialEmail: v.companyId.officialEmail,
        phone: v.companyId.phone, sector: v.companyId.sector, district: v.companyId.district,
        verificationStatus: v.companyId.verificationStatus,
      } : null,
      user: v.userId ? { id: v.userId._id.toString(), fullName: v.userId.fullName, email: v.userId.email, phone: v.userId.phone } : null,
    })));
  } catch (err) { next(err); }
};
const adminDetail = async (req, res, next) => {
  try {
    const verification = await CompanyVerification.findById(req.params.id).populate("companyId").populate("userId", "fullName email phone role").lean();
    if (!verification) return res.status(404).json({ message: "Verification request not found" });

    const docs = {};
    for (const [key, id] of [
      ["logo", verification.logoFileId],
      ["registrationDocument", verification.registrationDocumentFileId],
    ]) {
      if (!id) continue;
      const asset = await FileAsset.findById(id).lean();
      if (asset) {
        docs[key] = {
          fileId: asset._id.toString(),
          name: asset.originalName,
          mimeType: asset.mimeType,
          size: asset.size,
          url: fileUrl(asset),
          downloadUrl: `/api/files/${asset._id}/download`,
        };
      }
    }

    res.json({
      ...serialise(verification),
      docs,
      company: verification.companyId
        ? {
            id: verification.companyId._id.toString(),
            companyName: verification.companyId.companyName,
            officialEmail: verification.companyId.officialEmail,
            phone: verification.companyId.phone,
            address: verification.companyId.address,
            district: verification.companyId.district,
            sector: verification.companyId.sector,
            description: verification.companyId.description,
            website: verification.companyId.website,
            businessRegistrationNumber: verification.companyId.businessRegistrationNumber,
            supportedTrades: verification.companyId.supportedTrades,
            contactPerson: verification.companyId.contactPerson,
            contactPosition: verification.companyId.contactPosition,
            verificationStatus: verification.companyId.verificationStatus,
          }
        : null,
      user: verification.userId
        ? { id: verification.userId._id.toString(), fullName: verification.userId.fullName, email: verification.userId.email, phone: verification.userId.phone }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

const adminDecide = async (req, res, next) => {
  try {
    const { decision, notes, requestedInfo } = req.body;
    const allowed = [COMPANY_VERIFICATION_STATUS.APPROVED, COMPANY_VERIFICATION_STATUS.REJECTED, COMPANY_VERIFICATION_STATUS.INFO_REQUESTED];
    if (!allowed.includes(decision)) return res.status(400).json({ message: "Invalid decision" });
    if (decision === COMPANY_VERIFICATION_STATUS.REJECTED && !String(notes || "").trim()) {
      return res.status(400).json({ message: "A rejection reason is required" });
    }

    const verification = await CompanyVerification.findById(req.params.id);
    if (!verification) return res.status(404).json({ message: "Verification request not found" });
    const before = { status: verification.status };

    verification.status = decision;
    verification.reviewedBy = req.user.id;
    verification.reviewedAt = new Date();
    verification.decisionNotes = notes || "";
    verification.requestedInfo = decision === COMPANY_VERIFICATION_STATUS.INFO_REQUESTED ? requestedInfo || notes : undefined;
    verification.history = verification.history || [];
    verification.history.push({
      status: decision,
      notes: notes || "",
      requestedInfo: verification.requestedInfo,
      reviewedBy: req.user.id,
      at: new Date(),
    });
    await verification.save();

    const profile = await CompanyProfile.findById(verification.companyId);
    if (profile) {
      profile.verificationStatus = decision;
      profile.verifiedBy = req.user.id;
      if (decision === COMPANY_VERIFICATION_STATUS.APPROVED) {
        profile.verifiedAt = new Date();
        profile.verificationNotes = notes || "";
        profile.requestedInfo = undefined;
      } else if (decision === COMPANY_VERIFICATION_STATUS.REJECTED) {
        profile.verificationNotes = notes || "Verification rejected";
      } else if (decision === COMPANY_VERIFICATION_STATUS.INFO_REQUESTED) {
        profile.requestedInfo = requestedInfo || notes || "Additional information requested";
      }
      await profile.save();
    }

    await audit(req, {
      action: `COMPANY_VERIFICATION_${decision}`,
      entityType: "CompanyVerification",
      entityId: verification._id,
      before,
      after: { status: decision, notes, requestedInfo: verification.requestedInfo },
      reason: notes,
    });

    const message =
      decision === COMPANY_VERIFICATION_STATUS.APPROVED
        ? "Your company was verified. You can now subscribe and publish vacancies."
        : decision === COMPANY_VERIFICATION_STATUS.REJECTED
        ? `Your company verification was rejected.${notes ? ` Reason: ${notes}` : ""}`
        : `Additional information is required to verify your company.${verification.requestedInfo ? ` Needed: ${verification.requestedInfo}` : ""}`;

    await notify(verification.userId, {
      category: NOTIFICATION_CATEGORY.COMPANY_VERIFICATION,
      title: `Company verification ${decision.replace(/_/g, " ").toLowerCase()}`,
      message,
      entityType: "CompanyVerification",
      entityId: verification._id,
    });

    res.json(serialise(verification));
  } catch (err) {
    next(err);
  }
};

module.exports = { companyMe, companyResubmit, adminList, adminDetail, adminDecide, serialise };