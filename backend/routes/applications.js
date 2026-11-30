const { authenticate, authorize } = require("../middleware/auth");
const applicationController = require("../controllers/applicationController");
const router = require("express").Router();

router.post("/internships/:internshipId", authenticate, authorize("STUDENT"), applicationController.apply);
router.get("/mine", authenticate, authorize("STUDENT"), applicationController.mine);
router.get("/internship/:internshipId", authenticate, authorize("COMPANY_SUPERVISOR", "PLATFORM_ADMIN", "ADMIN"), applicationController.forInternship);
router.get("/:id", authenticate, applicationController.detail);
router.patch("/:id/status", authenticate, authorize("COMPANY_SUPERVISOR", "PLATFORM_ADMIN", "ADMIN"), applicationController.updateStatus);

module.exports = router;