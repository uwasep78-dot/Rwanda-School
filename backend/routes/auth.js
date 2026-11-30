const { handleValidation } = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const {
  registerValidation,
  companyRegisterValidation,
  loginValidation,
  registerStudent,
  registerCompany,
  login,
  me,
} = require("../controllers/authController");
const router = require("express").Router();

router.post("/register/student", registerValidation, handleValidation, registerStudent);
router.post("/register/company", companyRegisterValidation, handleValidation, registerCompany);
router.post("/login", loginValidation, handleValidation, login);
router.get("/me", authenticate, me);

module.exports = router;
