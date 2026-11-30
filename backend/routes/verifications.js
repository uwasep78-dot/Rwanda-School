const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const studentVerificationController = require("../controllers/studentVerificationController");
const companyVerificationController = require("../controllers/companyVerificationController");

router.get("/student/me", authenticate, authorize("STUDENT"), studentVerificationController.studentMe);
router.put("/student/me", authenticate, authorize("STUDENT"), studentVerificationController.studentResubmit);
router.post("/student/me/resubmit", authenticate, authorize("STUDENT"), studentVerificationController.studentResubmit);

router.get("/company/me", authenticate, authorize("COMPANY_SUPERVISOR"), companyVerificationController.companyMe);
router.put("/company/me", authenticate, authorize("COMPANY_SUPERVISOR"), companyVerificationController.companyResubmit);

module.exports = router;