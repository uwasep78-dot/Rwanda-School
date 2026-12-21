const { rateLimit } = require("express-rate-limit");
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
} = require("../controllers/authController");
const router = require("express").Router();

// Slow repeated password guesses and automated account creation.
const registrationLimiter = rateLimit({\n  windowMs: 60 * 60 * 1000,\n  limit: 5,\n  standardHeaders: "draft-8",\n  legacyHeaders: false,\n  message: { message: "Too many registration attempts. Please try again later." },\n});\n\nconst loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

router.post("/register/student", registrationLimiter, registerValidation, handleValidation, registerStudent);
router.post("/register/company", registrationLimiter, companyRegisterValidation, handleValidation, registerCompany);
router.post("/login", loginLimiter, loginValidation, handleValidation, login);
router.post("/google", loginLimiter, googleLogin);
router.get("/me", authenticate, me);

module.exports = router;
