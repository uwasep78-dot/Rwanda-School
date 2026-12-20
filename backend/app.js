const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");

const authRoutes = require("./routes/auth");
const { me, paymentConfig } = require("./controllers/authController");
const internshipRoutes = require("./routes/internships");
const applicationRoutes = require("./routes/applications");
const healthRoutes = require("./routes/health");
const companyRoutes = require("./routes/companies");
const tradeRoutes = require("./routes/trades");
const adminRoutes = require("./routes/admin");
const profileRoutes = require("./routes/profiles");
const messagingRoutes = require("./routes/messaging");
const verificationRoutes = require("./routes/verifications");
const schoolRoutes = require("./routes/schools");
const geoRoutes = require("./routes/geo");
const uploadRoutes = require("./routes/uploads");
const registerUploadRoutes = require("./routes/registerUploads");
const fileRoutes = require("./routes/files");
const notificationRoutes = require("./routes/notifications");
const aiRoutes = require("./routes/ai");
const { notFound, errorHandler } = require("./middleware/error");
const { authenticate } = require("./middleware/auth");
const fileService = require("./services/fileService");

function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "default-src": ["'self'"],
          "img-src": ["'self'", "data:", "blob:"],
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
          "script-src": ["'self'"],
          "connect-src": [
            "'self'",
            "https://rwanda-school-api-v2.onrender.com",
            "https://rwanda-school-api-2q1t.onrender.com",
            "https://rwanda-school-api.onrender.com"
          ],
          "frame-src": ["'self'", "blob:"],
          "object-src": ["'self'", "blob:"],
        },
      },
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  const configuredOrigins = [
    process.env.CLIENT_ORIGIN,
    ...(process.env.CLIENT_ORIGINS || "").split(","),
  ]
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedOrigins = new Set([
    "https://rwanda-school.netlify.app",
    "https://rwanda-interconnect.web.app",
    "https://rwanda-interconnect.firebaseapp.com",
    ...configuredOrigins,
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
    "http://localhost:5050",
    "http://localhost:5051",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5050",
    "http://127.0.0.1:5051",
  ]);

  app.use(
    cors({
      origin(origin, callback) {
        const isNetlifyDeploy = Boolean(origin) && origin.startsWith("https://") && origin.endsWith("--rwanda-school.netlify.app") && origin.split(".")[0].includes("--rwanda-school");
        if (!origin || allowedOrigins.has(origin) || isNetlifyDeploy) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
      credentials: true,
    })
  );

  // Public file URLs are resolved through metadata so private categories (including
  // historical chat uploads) cannot be exposed by a static-directory mount.
  app.get("/files-public/:fileId/:name?", async (req, res, next) => {
    try {
      const asset = await fileService.findByFileId(req.params.fileId);
      if (!asset || asset.category !== "logo" || asset.visibility !== "public") {
        return res.status(404).json({ message: "File not found" });
      }
      res.setHeader("Cache-Control", "public, max-age=3600");
      await fileService.streamById(asset, res);
    } catch (err) {
      if (err instanceof fileService.HttpError) return res.status(err.status).json({ message: err.message });
      next(err);
    }
  });

  app.use("/api/health", healthRoutes);
  app.use("/api/config/payment", paymentConfig);
  app.use("/api/auth", authRoutes);
  app.use("/api/register-uploads", registerUploadRoutes);
  app.get("/api/users/me", authenticate, me);
  app.use("/api/uploads", uploadRoutes);
  app.use("/api/files", fileRoutes);
  app.use("/api/internships", internshipRoutes);
  app.use("/api/applications", applicationRoutes);
  app.use("/api/companies", companyRoutes);
  app.use("/api/trades", tradeRoutes);
  app.use("/api/schools", schoolRoutes);
  app.use("/api/geo", geoRoutes);
  app.use("/api/verifications", verificationRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/profiles", profileRoutes);
  app.use("/api", messagingRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
