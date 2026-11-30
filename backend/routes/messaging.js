const { authenticate } = require("../middleware/auth");
const { Conversation, Message, Notification } = require("../models/AllModels");
const MessageAttachment = require("../models/MessageAttachment");
const User = require("../models/User");
const CompanyProfile = require("../models/CompanyProfile");
const FileAsset = require("../models/FileAsset");
const fileService = require("../services/fileService");
const { audit } = require("../services/audit");
const { notify } = require("../services/notify");
const { NOTIFICATION_CATEGORY } = require("../config/constants");
const { HttpError } = fileService;
const router = require("express").Router();

function attachmentDto(a) {
  return {
    fileId: a.fileId ? a.fileId.toString() : null,
    name: a.name,
    size: a.size,
    mimeType: a.mimeType,
    url: a.fileId ? `/api/files/${a.fileId}` : null,
    downloadUrl: a.fileId ? `/api/files/${a.fileId}/download` : null,
  };
}

function messageDto(m) {
  return {
    id: m._id.toString(),
    conversationId: m.conversationId ? m.conversationId.toString() : null,
    senderId: m.senderId ? m.senderId.toString() : null,
    content: m.content,
    attachments: (m.attachments || []).map(attachmentDto),
    createdAt: m.createdAt,
    readBy: (m.readBy || []).map(String),
  };
}

router.get("/contacts/search", authenticate, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json([]);
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const me = req.user.id;
    const [users, companies] = await Promise.all([
      User.find({ _id: { $ne: me }, $or: [{ fullName: re }, { email: re }] }, { fullName: 1, email: 1, role: 1 }).limit(15).lean(),
      CompanyProfile.find({ companyName: re }, { companyName: 1, userId: 1, verificationStatus: 1, officialEmail: 1, logoFileId: 1 }).limit(15).lean(),
    ]);
    const byId = new Map();
    for (const u of users) byId.set(u._id.toString(), { id: u._id.toString(), fullName: u.fullName, email: u.email, role: u.role });
    for (const c of companies) {
      const id = c.userId?.toString();
      if (!id || id === me) continue;
      const entry = byId.get(id) || { id, fullName: c.companyName, email: c.officialEmail || "", role: "COMPANY_SUPERVISOR" };
      entry.companyName = c.companyName;
      entry.verificationStatus = c.verificationStatus;
      entry.logoUrl = c.logoFileId ? `/api/files/${c.logoFileId}` : null;
      byId.set(id, entry);
    }
    res.json([...byId.values()].slice(0, 20));
  } catch (e) { next(e); }
});

router.post("/conversations", authenticate, async (req, res, next) => {
  try {
    const { participantId } = req.body;
    if (!participantId) return res.status(400).json({ message: "participantId is required" });
    if (String(participantId) === String(req.user.id)) return res.status(400).json({ message: "Cannot start a conversation with yourself" });
    const participant = await User.findById(participantId).select("_id fullName role").lean();
    if (!participant) return res.status(404).json({ message: "User not found" });
    let conv = await Conversation.findOne({ participants: { $all: [req.user.id, participantId] } });
    if (!conv) conv = await Conversation.create({ participants: [req.user.id, participantId] });
    res.json(conv);
  } catch (e) { next(e); }
});

router.get("/conversations", authenticate, async (req, res, next) => {
  try {
    const convs = await Conversation.find({ participants: req.user.id }).sort({ lastMessageAt: -1 }).limit(200);
    const populated = await Promise.all(convs.map(async (c) => {
      const otherId = c.participants.map(String).find(p => p !== req.user.id);
      let other = null;
      if (otherId) {
        const otherUser = await User.findById(otherId, { fullName: 1, email: 1, role: 1 }).lean();
        const company = await CompanyProfile.findOne({ userId: otherId }, { companyName: 1, verificationStatus: 1, logoFileId: 1 }).lean();
        other = otherUser
          ? {
              id: otherUser._id.toString(),
              fullName: otherUser.fullName,
              email: otherUser.email,
              role: otherUser.role,
              companyName: company ? company.companyName : null,
              verificationStatus: company ? company.verificationStatus : null,
              logoUrl: company && company.logoFileId ? `/api/files/${company.logoFileId}` : null,
            }
          : null;
      }
      return { ...c.toObject(), id: c._id.toString(), other };
    }));
    res.json(populated);
  } catch (e) { next(e); }
});

async function assertParticipant(convId, userId) {
  const conv = await Conversation.findById(convId);
  if (!conv) return { conv: null, ok: false, status: 404, message: "Conversation not found" };
  if (!conv.participants.map(String).includes(String(userId))) {
    return { conv, ok: false, status: 403, message: "Forbidden" };
  }
  return { conv, ok: true };
}

async function buildAttachments(req, senderId) {
  const ids = [];
  if (Array.isArray(req.body.attachments)) {
    for (const a of req.body.attachments) {
      if (typeof a === "string") ids.push(a);
      else if (a && a.fileId) ids.push(a.fileId);
    }
  }
  const files = Array.isArray(req.files) ? req.files : req.file ? [req.file] : [];
  const attachments = [];

  for (const fileId of ids) {
    if (!fileId) continue;
    const asset = await FileAsset.findById(fileId);
    if (!asset) throw new HttpError(400, "Attachment not found");
    if (asset.category !== "chat") throw new HttpError(400, "File must be uploaded as a chat attachment");
    if (String(asset.ownerId) !== String(senderId)) throw new HttpError(403, "Attachment belongs to another account");
    if (fileService.CONFIG.limits.chat < asset.size) throw new HttpError(413, "Attachment is too large");
    attachments.push({ asset, file: null });
  }

  for (const file of files) {
    const result = await fileService.saveFromMulter(file, { category: "chat", ownerId: senderId, uploadedBy: senderId });
    const asset = await FileAsset.findById(result.fileId);
    attachments.push({ asset, file: result });
  }

  return attachments.map((a) => ({
    fileId: a.asset._id,
    name: a.file ? a.file.name : a.asset.originalName,
    size: a.asset.size,
    mimeType: a.asset.mimeType,
    url: `/api/files/${a.asset._id}`,
  }));
}

async function sendMessage(req, res, next) {
  try {
    const { conv, ok, status, message } = await assertParticipant(req.params.id, req.user.id);
    if (!ok) return res.status(status).json({ message });

    const attachments = await buildAttachments(req, req.user.id);
    const content = String(req.body.content || "").trim();
    if (!content && attachments.length === 0) return res.status(400).json({ message: "Message text or an attachment is required" });

    const summary = content || (attachments.length ? `[${attachments.length} attachment${attachments.length > 1 ? "s" : ""}]` : "");

    const msg = await Message.create({ conversationId: conv._id, senderId: req.user.id, content, attachments });
    conv.lastMessage = summary;
    conv.lastMessageAt = new Date();
    await conv.save();

    if (attachments.length) {
      await MessageAttachment.insertMany(
        attachments.map((a) => ({
          messageId: msg._id,
          fileId: a.fileId,
          name: a.name,
          size: a.size,
          mimeType: a.mimeType,
          uploadedBy: req.user.id,
        }))
      );
    }

    const other = conv.participants.map(String).find((p) => p !== String(req.user.id));
    if (other) {
      await notify(other, {
        category: NOTIFICATION_CATEGORY.MESSAGE_RECEIVED,
        title: "New message",
        message: summary.slice(0, 200),
        entityType: "Conversation",
        entityId: conv._id,
      });
    }

    res.status(201).json(messageDto(msg));
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}

async function listMessages(req, res, next) {
  try {
    const { conv, ok, status, message } = await assertParticipant(req.params.id, req.user.id);
    if (!ok) return res.status(status).json({ message });
    const msgs = await Message.find({ conversationId: conv._id }).sort({ createdAt: 1 }).limit(500).lean();
    res.json(msgs.map(messageDto));
  } catch (e) { next(e); }
}

async function listAttachments(req, res, next) {
  try {
    const { conv, ok, status, message } = await assertParticipant(req.params.id, req.user.id);
    if (!ok) return res.status(status).json({ message });
    const rows = await MessageAttachment.find({}).populate({ path: "messageId", match: { conversationId: conv._id } }).lean();
    const filtered = rows.filter((r) => r.messageId);
    res.json(filtered.map((r) => ({
      id: r._id.toString(),
      fileId: r.fileId ? r.fileId.toString() : null,
      name: r.name,
      size: r.size,
      mimeType: r.mimeType,
      url: r.fileId ? `/api/files/${r.fileId}` : null,
      downloadUrl: r.fileId ? `/api/files/${r.fileId}/download` : null,
      createdAt: r.createdAt,
    })));
  } catch (e) { next(e); }
}

const { single, array, handleMulterErrors } = require("../middleware/upload");

// ... (rest of the file)

router.post("/conversations/:id/messages", authenticate, array("files", 10), handleMulterErrors, sendMessage);
router.get("/conversations/:id/messages", authenticate, listMessages);
router.get("/conversations/:id/attachments", authenticate, listAttachments);

module.exports = router;