const { authenticate, optionalAuth, authorize } = require("../middleware/auth");
const { handleValidation } = require("../middleware/validate");
const internshipController = require("../controllers/internshipController");
const router = require("express").Router();

router.get("/", optionalAuth, internshipController.list);
router.get("/mine", authenticate, authorize("COMPANY_SUPERVISOR"), internshipController.mine);
router.get("/:id", optionalAuth, internshipController.get);
router.post("/", authenticate, authorize("COMPANY_SUPERVISOR"), internshipController.createValidation, handleValidation, internshipController.create);
router.put("/:id", authenticate, authorize("COMPANY_SUPERVISOR"), internshipController.update);
router.post("/:id/payment", authenticate, authorize("COMPANY_SUPERVISOR"), internshipController.submitPayment);
router.patch("/:id/approve", authenticate, authorize("PLATFORM_ADMIN", "ADMIN"), require("../controllers/paymentAdminController").adminApproveInternship);
router.patch("/:id/close", authenticate, authorize("COMPANY_SUPERVISOR"), internshipController.close);

module.exports = router;