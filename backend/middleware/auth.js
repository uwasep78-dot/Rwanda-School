const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Every authenticated request checks current account state and role in MongoDB.
// This makes account suspension and role changes effective immediately.
const authenticate = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing or invalid token" });
  }
  try {
    const decoded = jwt.verify(header.substring(7), process.env.JWT_SECRET);
    if (!decoded.sub) return res.status(401).json({ message: "Invalid or expired token" });
    const user = await User.findById(decoded.sub).select("_id email role enabled").lean();
    if (!user || user.enabled === false) {
      return res.status(401).json({ message: "Account unavailable. Please sign in again." });
    }
    req.user = { id: user._id.toString(), email: user.email, role: user.role };
    return next();
  } catch (err) {
    if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError") {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    return next(err);
  }
};

// Public endpoints may personalize results for a valid, active account only.
const optionalAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return next();
  try {
    const decoded = jwt.verify(header.substring(7), process.env.JWT_SECRET);
    if (decoded.sub) {
      const user = await User.findById(decoded.sub).select("_id email role enabled").lean();
      if (user && user.enabled !== false) {
        req.user = { id: user._id.toString(), email: user.email, role: user.role };
      }
    }
    return next();
  } catch (err) {
    if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError") return next();
    return next(err);
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Forbidden" });
  }
  next();
};

module.exports = { authenticate, optionalAuth, authorize };
