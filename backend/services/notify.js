const Notification = require("../models/AllModels").Notification;
const User = require("../models/User");
const { NOTIFICATION_CATEGORY, ADMIN_ROLES } = require("../config/constants");

async function notify(userId, { category, title, message, entityType, entityId, meta, type }) {
  if (!userId) return null;
  try {
    return await Notification.create({
      userId,
      title,
      message,
      type: type || category || NOTIFICATION_CATEGORY.GENERAL,
      category: category || NOTIFICATION_CATEGORY.GENERAL,
      entityType,
      entityId,
      meta,
    });
  } catch (err) {
    console.error("Notification failed:", err.message);
    return null;
  }
}

async function notifyRole(role, payload) {
  const filter = Array.isArray(role) ? { role: { $in: role } } : { role };
  const users = await User.find({ ...filter, enabled: true }).select("_id").lean();
  const results = [];
  for (const u of users) {
    results.push(await notify(u._id, payload));
  }
  return results.filter(Boolean);
}

async function notifyAdmins(payload) {
  return notifyRole(ADMIN_ROLES, payload);
}

async function unreadCount(userId) {
  return Notification.countDocuments({ userId, read: false });
}

module.exports = { notify, notifyRole, notifyAdmins, unreadCount };