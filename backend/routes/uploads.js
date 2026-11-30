const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");

const { authenticate, authorize } = require("../middleware/auth");
const { single, handleMulterErrors } = require("../middleware/upload");
const fileService = require("../services/fileService");
const { HttpError } = fileService;
const { ROLES } = require("../config/constants");

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many uploads. Please try again later." },
});

const CATEGORY_BY_ROUTE = {
  logo: "logo",
  document: "document",
  chat: "chat",
};

router.post("/:kind", authenticate, uploadLimiter, (req, res, next) => {
  const kind = req.params.kind;
  const category = CATEGORY_BY_ROUTE[kind];
  if (!category) return res.status(404).json({ message: "Unknown upload target" });
  const handler = single("file");
  handler(req, res, (err) => {
    if (err) return handleMulterErrors(err, req, res, next);
    next();
  });
}, async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    if (kind === "logo") {
      if (req.user.role !== ROLES.COMPANY) return res.status(403).json({ message: "Only company accounts can upload a logo" });
      const result = await fileService.saveFromMulter(req.file, {
        category: "logo",
        ownerId: req.user.id,
        uploadedBy: req.user.id,
      });
      return res.status(201).json(result);
    }

    if (kind === "document") {
      if (![ROLES.STUDENT, ROLES.COMPANY].includes(req.user.role)) {
        return res.status(403).json({ message: "Only student or company accounts can upload documents" });
      }
      const category = req.body.category === "company_registration" ? "company_registration" : "document";
      const result = await fileService.saveFromMulter(req.file, {
        category,
        ownerId: req.user.id,
        uploadedBy: req.user.id,
      });
      return res.status(201).json(result);
    }

    if (kind === "chat") {
      const result = await fileService.saveFromMulter(req.file, {
        category: "chat",
        ownerId: req.user.id,
        uploadedBy: req.user.id,
      });
      return res.status(201).json(result);
    }

    return res.status(404).json({ message: "Unknown upload target" });
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
});

router.get("/:kind", (req, res) => {
  res.status(405).json({ message: "Use POST with multipart/form-data and field name 'file'" });
});

module.exports = router;