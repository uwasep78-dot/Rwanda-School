const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const { Notification } = require("../models/AllModels");

router.get("/", authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 30);
    const filter = { userId: req.user.id };
    if (req.query.unread === "1") filter.read = false;
    if (req.query.category && req.query.category !== "ALL") filter.category = req.query.category;

    const [items, unread, total] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Notification.countDocuments({ userId: req.user.id, read: false }),
      Notification.countDocuments(filter),
    ]);
    res.json({ items, unread, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/read", authenticate, async (req, res, next) => {
  try {
    await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.patch("/read-all", authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user.id }, { read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;