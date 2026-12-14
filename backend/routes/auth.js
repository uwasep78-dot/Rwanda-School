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

// Slow repeated password guesses without exposing whether an account exists.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

router.post("/register/student", registerValidation, handleValidation, registerStudent);
router.post("/register/company", companyRegisterValidation, handleValidation, registerCompany);
router.post("/login", loginLimiter, loginValidation, handleValidation, login);
router.post("/google", loginLimiter, googleLogin);
router.get("/me", authenticate, me);

module.exports = router;
