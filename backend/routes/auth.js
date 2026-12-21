const { rateLimit } = require("express-rate-limit");
const { body } = require("express-validator");
const { handleValidation } = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const {
  registerValidation,
  companyRegisterValidation,
  loginValidation,
  registerStudent,
  registerCompany,
  login,
  googleLogin,
  me,
  requestPasswordReset,
  resetPassword,
} = require("../controllers/authController");
const router = require("express").Router();

// Slow repeated password guesses and automated account creation.
const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many registration attempts. Please try again later." },
});
const passwordResetRequestLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 3, standardHeaders: "draft-8", legacyHeaders: false });
const passwordResetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false });
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

router.post("/register/student", registrationLimiter, registerValidation, handleValidation, registerStudent);
router.post("/register/company", registrationLimiter, companyRegisterValidation, handleValidation, registerCompany);
router.post("/login", loginLimiter, loginValidation, handleValidation, login);
router.post("/forgot-password", passwordResetRequestLimiter, body("email").trim().isEmail().isLength({ max: 254 }).normalizeEmail(), handleValidation, requestPasswordReset);
router.post("/reset-password", passwordResetLimiter, body("token").isString().isLength({ min: 64, max: 64 }), body("password").isString().isLength({ min: 12, max: 72 }), handleValidation, resetPassword);
router.post("/google", loginLimiter, googleLogin);
router.get("/me", authenticate, me);

module.exports = router;
