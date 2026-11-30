const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const schoolController = require("../controllers/schoolController");

const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many validation attempts. Try again later." },
});

router.get("/", schoolController.list);
router.post("/validate", validateLimiter, schoolController.validate);

module.exports = router;