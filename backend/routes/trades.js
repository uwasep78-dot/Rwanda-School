const router = require("express").Router();
const { body } = require("express-validator");
const { handleValidation } = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const Trade = require("../models/Trade");

router.get("/", async (req, res, next) => {
  try {
    const trades = await Trade.find({ active: true }).sort({ name: 1 });
    res.json(trades);
  } catch (err) { next(err); }
});

router.post(
  "/",
  authenticate,
  authorize("PLATFORM_ADMIN", "ADMIN"),
  [body("name").trim().notEmpty().withMessage("Trade name is required")],
  handleValidation,
  async (req, res, next) => {
    try {
      const trade = await Trade.create({ name: req.body.name.trim(), active: true });
      res.status(201).json(trade);
    } catch (err) {
      if (err && err.code === 11000) return res.status(409).json({ message: "Trade already exists" });
      next(err);
    }
  }
);

router.put(
  "/:id",
  authenticate,
  authorize("PLATFORM_ADMIN", "ADMIN"),
  [body("name").trim().notEmpty().withMessage("Trade name is required")],
  handleValidation,
  async (req, res, next) => {
    try {
      const trade = await Trade.findByIdAndUpdate(req.params.id, { name: req.body.name.trim() }, { new: true });
      if (!trade) return res.status(404).json({ message: "Trade not found" });
      res.json(trade);
    } catch (err) {
      if (err && err.code === 11000) return res.status(409).json({ message: "Trade already exists" });
      next(err);
    }
  }
);

router.delete(
  "/:id",
  authenticate,
  authorize("PLATFORM_ADMIN", "ADMIN"),
  async (req, res, next) => {
    try {
      const trade = await Trade.findByIdAndDelete(req.params.id);
      if (!trade) return res.status(404).json({ message: "Trade not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  }
);

module.exports = router;
