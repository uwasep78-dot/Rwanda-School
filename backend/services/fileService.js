const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const FileAsset = require("../models/FileAsset");

const STORAGE_ROOT = path.join(__dirname, "..", "storage");
const PUBLIC_ROOT = path.join(STORAGE_ROOT, "public");
const PRIVATE_ROOT = path.join(STORAGE_ROOT, "private");

const CONFIG = {
  limits: {
    logo: 5 * 1024 * 1024,
    document: 10 * 1024 * 1024,
    chat: 25 * 1024 * 1024,
  },
  mime: {
    logo: ["image/png", "image/jpeg"],
    document: ["application/pdf", "image/png", "image/jpeg"],
    chat: [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
};

const PUBLIC_CATEGORIES = ["logo", "chat"];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function ensureRoot() {
  for (const dir of [STORAGE_ROOT, PUBLIC_ROOT, PRIVATE_ROOT]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
ensureRoot();

const SIGNATURES = [
  { mime: "application/pdf", test: (b) => b.slice(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: "application/msword", test: (b) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0 },
  {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04,
  },
];

function sniff(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) return null;
  for (const sig of SIGNATURES) {
    try {
      if (sig.test(buffer)) return sig.mime;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function categoryConfig(category) {
  if (CONFIG.limits[category]) return { limit: CONFIG.limits[category], mime: CONFIG.mime[category] };
  if (CONFIG.limits.document) return { limit: CONFIG.limits.document, mime: CONFIG.mime.document };
  return { limit: CONFIG.limits.document, mime: CONFIG.mime.document };
}

function sanitizeName(name) {
  const base = path.basename(String(name || "upload"));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "");
  return cleaned.slice(-120) || "upload";
}

function destination(category, storedName) {
  const visibility = PUBLIC_CATEGORIES.includes(category) ? "public" : "private";
  const dir = path.join(visibility === "public" ? PUBLIC_ROOT : PRIVATE_ROOT, category);
  fs.mkdirSync(dir, { recursive: true });
  return { dir, visibility, absolutePath: path.join(dir, storedName) };
}

async function save(buffer, { category, originalName, mimeType, ownerId, uploadedBy }) {
  if (!buffer || !buffer.length) throw new HttpError(400, "File is empty");
  const cfg = categoryConfig(category);
  if (buffer.length > cfg.limit) {
    throw new HttpError(413, `File exceeds the ${Math.round(cfg.limit / (1024 * 1024))} MB limit`);
  }
  if (cfg.mime && !cfg.mime.includes(mimeType)) {
    throw new HttpError(400, `Unsupported file type: ${mimeType}`);
  }
  const detected = sniff(buffer);
  if (!detected) throw new HttpError(400, "File content is not a supported document");
  if (cfg.mime && !cfg.mime.includes(detected)) {
    throw new HttpError(400, "File content does not match an accepted document type");
  }

  const storedName = crypto.randomUUID();
  const { absolutePath, visibility } = destination(category, storedName);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  fs.writeFileSync(absolutePath, buffer);

  const asset = await FileAsset.create({
    storedName,
    originalName: sanitizeName(originalName),
    mimeType: detected,
    size: buffer.length,
    category,
    visibility,
    ownerId: ownerId || null,
    uploadedBy: uploadedBy || ownerId || null,
    sha256,
  });

  return {
    fileId: asset._id,
    id: asset._id.toString(),
    name: asset.originalName,
    url: fileUrl(asset),
    size: asset.size,
    mimeType: asset.mimeType,
    category: asset.category,
  };
}

async function saveFromMulter(file, opts = {}) {
  return save(file.buffer, {
    category: opts.category || "document",
    originalName: file.originalname,
    mimeType: file.mimetype,
    ownerId: opts.ownerId,
    uploadedBy: opts.uploadedBy || opts.ownerId,
  });
}

function fileUrl(asset) {
  const prefix = asset.visibility === "public" ? "/files-public" : "/api/files";
  return `${prefix}/${asset._id}/${encodeURIComponent(asset.originalName || "file")}`;
}

async function findByFileId(fileId) {
  if (!fileId) return null;
  return FileAsset.findById(fileId);
}

async function resolve(fileId) {
  const asset = await findByFileId(fileId);
  if (!asset) throw new HttpError(404, "File not found");
  const base = asset.visibility === "public" ? PUBLIC_ROOT : PRIVATE_ROOT;
  const absolutePath = path.join(base, asset.category, asset.storedName);
  if (!absolutePath.startsWith(base)) throw new HttpError(404, "File not found");
  if (!fs.existsSync(absolutePath)) throw new HttpError(404, "File not found");
  return { asset, absolutePath };
}

async function stream(fileId, res, { download = false } = {}) {
  const { asset, absolutePath } = await resolve(fileId);
  res.setHeader("Content-Type", asset.mimeType);
  res.setHeader("Content-Length", String(asset.size));
  const safeName = sanitizeName(asset.originalName).replace(/"/g, "");
  const disposition = download ? "attachment" : "inline";
  res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
  fs.createReadStream(absolutePath).pipe(res);
  return asset;
}

async function streamById(asset, res, { download = false } = {}) {
  const base = asset.visibility === "public" ? PUBLIC_ROOT : PRIVATE_ROOT;
  const absolutePath = path.join(base, asset.category, asset.storedName);
  if (!absolutePath.startsWith(base)) throw new HttpError(404, "File not found");
  if (!fs.existsSync(absolutePath)) throw new HttpError(404, "File not found");

  res.setHeader("Content-Type", asset.mimeType);
  res.setHeader("Content-Length", String(asset.size));
  const safeName = sanitizeName(asset.originalName).replace(/"/g, "");
  const disposition = download ? "attachment" : "inline";
  res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
  fs.createReadStream(absolutePath).pipe(res);
  return asset;
}

async function remove(fileId) {
  const asset = await findByFileId(fileId);
  if (!asset) return false;
  const base = asset.visibility === "public" ? PUBLIC_ROOT : PRIVATE_ROOT;
  const absolutePath = path.join(base, asset.category, asset.storedName);
  if (fs.existsSync(absolutePath)) fs.unlinkSync(absolutePath);
  await FileAsset.deleteOne({ _id: asset._id });
  return true;
}

async function canAccess(asset, user) {
  if (!asset) return false;
  if (!user) return false;
  const uid = String(user.id);
  const isAdmin = user.role === "PLATFORM_ADMIN" || user.role === "ADMIN";

  // Public-by-nature assets: logos are shown across the platform, chat files are
  // additionally scoped to conversation participants by the caller.
  if (asset.category === "logo") return true;
  if (asset.category === "chat") return isAdmin || String(asset.ownerId) === uid || String(asset.uploadedBy) === uid;

  if (String(asset.ownerId) === uid || String(asset.uploadedBy) === uid) return true;
  if (isAdmin) return true;

  return false;
}

module.exports = {
  CONFIG,
  STORAGE_ROOT,
  PUBLIC_ROOT,
  PRIVATE_ROOT,
  HttpError,
  sniff,
  sanitizeName,
  save,
  saveFromMulter,
  fileUrl,
  findByFileId,
  resolve,
  stream,
  streamById,
  remove,
  canAccess,
};