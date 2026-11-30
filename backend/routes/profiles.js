const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const StudentProfile = require("../models/StudentProfile");

const adminOnly = [authenticate, authorize("PLATFORM_ADMIN", "ADMIN")];

router.get("/student/me", authenticate, authorize("STUDENT"), async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    res.json(profile);
  } catch (err) { next(err); }
});

router.get("/student/:userId", ...adminOnly, async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ userId: req.params.userId });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    res.json(profile);
  } catch (err) { next(err); }
});

module.exports = router;
