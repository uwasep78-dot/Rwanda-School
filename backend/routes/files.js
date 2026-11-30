const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");

const { authenticate } = require("../middleware/auth");
const fileService = require("../services/fileService");
const { HttpError, fileUrl } = fileService;

// File routes are reached from <img src>, <a href> and iframe srcdoc, none of
// which can carry an Authorization header. Accept the token from the query
// string as a fallback so embedded images and download links work.
function parseFileToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) return header.substring(7);
  if (req.query && req.query.token) return String(req.query.token);
  return null;
}

function fileAuth(req, res, next) {
  const token = parseFileToken(req);
  if (!token) return res.status(401).json({ message: "Missing or invalid token" });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.sub, email: decoded.email, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}
const Conversation = require("../models/AllModels").Conversation;
const Application = require("../models/Application");
const Internship = require("../models/Internship");
const CompanyProfile = require("../models/CompanyProfile");
const Payment = require("../models/AllModels").Payment;
const FileAsset = require("../models/FileAsset");

const ADMIN_ROLES = ["PLATFORM_ADMIN", "ADMIN"];

function isAdmin(user) {
  return user && ADMIN_ROLES.includes(user.role);
}

async function chatAccess(asset, user) {
  const Message = require("../models/AllModels").Message;
  const message = await Message.findOne({ "attachments.fileId": asset._id }).lean();
  if (!message) return String(asset.ownerId) === String(user.id);
  const conv = await Conversation.findById(message.conversationId).lean();
  if (!conv) return false;
  return conv.participants.map(String).includes(String(user.id));
}

async function applicationAccess(asset, user) {
  const ApplicationDocument = require("../models/ApplicationDocument");
  const doc = await ApplicationDocument.findOne({ fileId: asset._id }).lean();
  if (!doc) return false;
  return applicationAccessById(doc.applicationId, user);
}

async function applicationAccessById(applicationId, user) {
  const application = await Application.findById(applicationId).lean();
  if (!application) return false;
  if (String(application.studentId) === String(user.id)) return true;
  if (isAdmin(user)) return true;
  const internship = await Internship.findById(application.internshipId).lean();
  if (!internship) return false;
  if (String(internship.companySupervisorEmail) === String(user.email)) return true;
  const profile = await CompanyProfile.findOne({ userId: user.id }).lean();
  if (profile && internship.companyId && String(internship.companyId) === String(profile._id)) return true;
  return false;
}

async function resolveAccess(asset, user) {
  if (asset.category === "chat") return chatAccess(asset, user);
  if (asset.category === "introduction_letter" || asset.category === "application_document") {
    return applicationAccess(asset, user);
  }
  if (asset.category === "document") {
    const application = await Application.findOne({ introLetterFileId: asset._id }).select("_id").lean();
    if (application) return applicationAccessById(application._id, user);
    return String(asset.ownerId) === String(user.id) || isAdmin(user);
  }
  if (asset.category === "payment_screenshot" || asset.category === "payment_sms") {
    if (isAdmin(user) || String(asset.ownerId) === String(user.id)) return true;
    const payment = await Payment.findOne({
      $or: [
        { "evidence.screenshotFileId": asset._id },
        { "evidence.smsFileId": asset._id },
      ],
    }).lean();
    if (!payment) return false;
    const profile = await CompanyProfile.findOne({ userId: user.id }).lean();
    return !!profile && String(profile._id) === String(payment.companyId);
  }
  return fileService.canAccess(asset, user);
}

router.get("/:fileId/meta", fileAuth, async (req, res, next) => {
  try {
    const asset = await fileService.findByFileId(req.params.fileId);
    if (!asset) return res.status(404).json({ message: "File not found" });
    const allowed = await resolveAccess(asset, req.user);
    if (!allowed) return res.status(403).json({ message: "Forbidden" });
    res.json({
      id: asset._id.toString(),
      name: asset.originalName,
      mimeType: asset.mimeType,
      size: asset.size,
      category: asset.category,
      url: fileService.fileUrl(asset),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:fileId", fileAuth, async (req, res, next) => {
  try {
    const asset = await fileService.findByFileId(req.params.fileId);
    if (!asset) return res.status(404).json({ message: "File not found" });
    const allowed = await resolveAccess(asset, req.user);
    if (!allowed) return res.status(403).json({ message: "Forbidden" });
    const download = req.query.download === "1" || req.query.download === "true";
    await fileService.stream(asset._id, res, { download });
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
});

router.get("/:fileId/download", fileAuth, async (req, res, next) => {
  try {
    const asset = await fileService.findByFileId(req.params.fileId);
    if (!asset) return res.status(404).json({ message: "File not found" });
    const allowed = await resolveAccess(asset, req.user);
    if (!allowed) return res.status(403).json({ message: "Forbidden" });
    await fileService.stream(asset._id, res, { download: true });
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
});

// ---- Admin: every file on the platform, with metadata + download URL ----
router.get("/admin/all", fileAuth, async (req, res, next) => {
  try {
    if (!req.user || (req.user.role !== "PLATFORM_ADMIN" && req.user.role !== "ADMIN")) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const category = req.query.category ? String(req.query.category) : null;
    const query = { _id: { $ne: null } };
    if (category) query.category = category;
    const assets = await FileAsset.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    res.json(assets.map((a) => ({
      id: a._id.toString(),
      fileId: a._id.toString(),
      name: a.originalName,
      mimeType: a.mimeType,
      size: a.size,
      category: a.category,
      visibility: a.visibility,
      url: fileUrl(a),
      downloadUrl: `/api/files/${a._id}/download`,
      owner: a.ownerId ? a.ownerId.toString() : null,
      uploadedBy: a.uploadedBy ? a.uploadedBy.toString() : null,
      createdAt: a.createdAt,
    })));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.resolveAccess = resolveAccess;