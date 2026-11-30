const AuditLog = require("../models/AuditLog");

async function audit(req, { action, entityType, entityId, before, after, reason }) {
  try {
    await AuditLog.create({
      actorId: req && req.user ? req.user.id : undefined,
      actorRole: req && req.user ? req.user.role : undefined,
      action,
      entityType,
      entityId,
      before,
      after,
      reason,
      ip: req ? req.ip || (req.headers && req.headers["x-forwarded-for"]) : undefined,
    });
  } catch (err) {
    console.error("Audit log failed:", err.message);
  }
}

function actionFor(decision) {
  return `ADMIN_${String(decision || "DECISION").toUpperCase()}`;
}

module.exports = { audit, actionFor };