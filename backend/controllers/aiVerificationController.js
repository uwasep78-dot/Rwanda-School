const StudentVerification = require("../models/StudentVerification");
const CompanyVerification = require("../models/CompanyVerification");
const { assessStudent, assessCompany } = require("../services/geminiVerification");
const { audit } = require("../services/audit");

async function runStudentAiReview(req, res, next) {
  try {
    const verification = await StudentVerification.findById(req.params.id);
    if (!verification) return res.status(404).json({ message: "Student verification request not found" });
    const assessment = await assessStudent(verification.snapshot || {});
    verification.aiAssessment = assessment;
    await verification.save();
    await audit(req, {
      action: "STUDENT_VERIFICATION_AI_REVIEWED",
      entityType: "StudentVerification",
      entityId: verification._id,
      after: { riskLevel: assessment.riskLevel, scope: assessment.scope },
    });
    res.json({ id: verification._id.toString(), aiAssessment: assessment });
  } catch (err) {
    next(err);
  }
}

async function runCompanyAiReview(req, res, next) {
  try {
    const verification = await CompanyVerification.findById(req.params.id);
    if (!verification) return res.status(404).json({ message: "Company verification request not found" });
    const assessment = await assessCompany(verification.snapshot || {});
    verification.aiAssessment = assessment;
    await verification.save();
    await audit(req, {
      action: "COMPANY_VERIFICATION_AI_REVIEWED",
      entityType: "CompanyVerification",
      entityId: verification._id,
      after: { riskLevel: assessment.riskLevel, scope: assessment.scope },
    });
    res.json({ id: verification._id.toString(), aiAssessment: assessment });
  } catch (err) {
    next(err);
  }
}

module.exports = { runStudentAiReview, runCompanyAiReview };
