const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");

const { single } = require("../middleware/upload");
const fileService = require("../services/fileService");
const { HttpError } = fileService;
const { ROLES } = require("../config/constants");

const REGISTER_UPLOAD_CATEGORIES = {
  student_id: { limit: fileService.CONFIG.limits.document, mime: fileService.CONFIG.mime.document },
  company_registration: { limit: fileService.CONFIG.limits.document, mime: fileService.CONFIG.mime.document },
  logo: { limit: fileService.CONFIG.limits.logo, mime: fileService.CONFIG.mime.logo },
};

const registerUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many uploads. Please try again later." },
});

function uploadFor(kind) {
  return (req, res, next) => {
    const cfg = REGISTER_UPLOAD_CATEGORIES[kind];
    if (!cfg) return res.status(404).json({ message: "Unknown upload target" });
    const handler = single("file");
    handler(req, res, async (err) => {
      if (err) {
        const status = err && err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(status).json({ message: err.message });
      }
      if (!req.file) return res.status(400).json({ message: "No file uploaded" });
      if (req.file.size > cfg.limit) {
        return res.status(413).json({ message: `File exceeds the ${Math.round(cfg.limit / (1024 * 1024))} MB limit` });
      }
      if (!cfg.mime.includes(req.file.mimetype)) {
        return res.status(400).json({ message: `Unsupported file type: ${req.file.mimetype}` });
      }
      try {
        const result = await fileService.saveFromMulter(req.file, {
          category: kind,
          ownerId: null,
          uploadedBy: null,
        });
        res.status(201).json(result);
      } catch (err2) {
        if (err2 instanceof HttpError) return res.status(err2.status).json({ message: err2.message });
        next(err2);
      }
    });
  };
}

for (const kind of Object.keys(REGISTER_UPLOAD_CATEGORIES)) {
  router.post(`/${kind}`, registerUploadLimiter, uploadFor(kind));
}

module.exports = router;