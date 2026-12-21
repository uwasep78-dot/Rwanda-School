const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { body } = require("express-validator");
const { handleValidation } = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");
const StudentVerification = require("../models/StudentVerification");
const CompanyVerification = require("../models/CompanyVerification");
const School = require("../models/School");
const CompanyProfile = require("../models/CompanyProfile");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const Trade = require("../models/Trade");
const AuditLog = require("../models/AuditLog");
const FileAsset = require("../models/FileAsset");
const { Payment, CompanySubscription, SubscriptionPlan, Notification } = require("../models/AllModels");
const { audit } = require("../services/audit");
const { notifyAdmins } = require("../services/notify");
const { NOTIFICATION_CATEGORY } = require("../config/constants");
const { fileUrl } = require("../services/fileService");
const studentVerificationController = require("../controllers/studentVerificationController");
const companyVerificationController = require("../controllers/companyVerificationController");
const paymentAdminController = require("../controllers/paymentAdminController");
const schoolController = require("../controllers/schoolController");
const internshipController = require("../controllers/internshipController");

const adminOnly = [authenticate, authorize("PLATFORM_ADMIN", "ADMIN")];

router.get("/stats", ...adminOnly, async (req, res, next) => {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
      students,
      companies,
      internships,
      applications,
      pendingCompanies,
      pendingStudents,
      pendingPayments,
      activeSubscriptions,
      expiringSubscriptions,
      suspendedSubscriptions,
      trades,
      reportedActivity,
    ] = await Promise.all([
      User.countDocuments({ role: "STUDENT" }),
      CompanyProfile.countDocuments(),
      Internship.countDocuments(),
      Application.countDocuments(),
      CompanyProfile.countDocuments({ verificationStatus: "PENDING_VERIFICATION" }),
      StudentProfile.countDocuments({ verificationStatus: "PENDING" }),
      Payment.countDocuments({ status: { $in: ["PENDING", "UNDER_REVIEW"] } }),
      CompanySubscription.countDocuments({ status: "ACTIVE" }),
      CompanySubscription.countDocuments({ status: "ACTIVE", expiryDate: { $lte: in30Days } }),
      CompanySubscription.countDocuments({ status: "SUSPENDED" }),
      Trade.countDocuments({ active: true }),
      AuditLog.countDocuments({ action: /SUSPICIOUS/ }),
    ]);

    res.json({
      students,
      companies,
      internships,
      applications,
      pendingCompanies,
      pendingStudents,
      pendingPayments,
      activeSubscriptions,
      expiringSubscriptions,
      suspendedSubscriptions,
      trades,
      reportedActivity,
      pendingVerifications: pendingCompanies + pendingStudents,
      monthStart,
    });
  } catch (err) { next(err); }
});

router.get("/directory", ...adminOnly, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim().slice(0, 80).toLowerCase();
    const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 500));
    const users = await User.find({ role: { $in: ["STUDENT", "COMPANY_SUPERVISOR"] } }, { passwordHash: 0 }).sort({ createdAt: -1 }).limit(limit).lean();
    const ids = users.map((u) => u._id);
    const [studentProfiles, companyProfiles] = await Promise.all([
      StudentProfile.find({ userId: { $in: ids } }).lean(),
      CompanyProfile.find({ userId: { $in: ids } }).lean(),
    ]);
    const studentsByUser = new Map(studentProfiles.map((p) => [String(p.userId), p]));
    const companiesByUser = new Map(companyProfiles.map((p) => [String(p.userId), p]));
    const rows = users.map((u) => {
      const student = studentsByUser.get(String(u._id));
      const company = companiesByUser.get(String(u._id));
      return {
        id: String(u._id), fullName: u.fullName, email: u.email, phone: u.phone, role: u.role, enabled: u.enabled, createdAt: u.createdAt,
        student: student ? { institution: student.institution, schoolName: student.schoolName, schoolCode: student.schoolCode, province: student.province, district: student.district, admissionNumber: student.admissionNumber, educationLevel: student.educationLevel, trade: student.trade, department: student.department, section: student.section, specialization: student.specialization, academicYear: student.academicYear, verificationStatus: student.verificationStatus, studentIdDocument: student.studentIdDocumentFileId ? { fileId: String(student.studentIdDocumentFileId), url: `/api/files/${student.studentIdDocumentFileId}`, downloadUrl: `/api/files/${student.studentIdDocumentFileId}/download` } : null } : null,
        company: company ? { companyName: company.companyName, officialEmail: company.officialEmail, phone: company.phone, address: company.address, district: company.district, sector: company.sector, description: company.description, website: company.website, businessRegistrationNumber: company.businessRegistrationNumber, supportedTrades: company.supportedTrades, contactPerson: company.contactPerson, contactPosition: company.contactPosition, verificationStatus: company.verificationStatus, registrationDocument: company.registrationDocumentFileId ? { fileId: String(company.registrationDocumentFileId), url: `/api/files/${company.registrationDocumentFileId}`, downloadUrl: `/api/files/${company.registrationDocumentFileId}/download` } : null, logo: company.logoFileId ? { fileId: String(company.logoFileId), url: `/api/files/${company.logoFileId}` } : null } : null,
      };
    }).filter((row) => !q || [row.fullName, row.email, row.phone, row.student?.schoolName, row.student?.admissionNumber, row.company?.companyName, row.company?.businessRegistrationNumber].some((v) => String(v || "").toLowerCase().includes(q)));
    res.json({ total: rows.length, limit, rows });
  } catch (err) { next(err); }
});

router.get("/users", ...adminOnly, async (req, res, next) => {");
      const match = new RegExp(escaped, "i");
      filter.$or = [{ fullName: match }, { email: match }, { phone: match }];
    }
    const users = await User.find(filter, { passwordHash: 0 }).sort({ createdAt: -1 }).limit(limit).lean();
    const ids = users.map((u) => u._id);
    const [studentProfiles, companyProfiles] = await Promise.all([
      StudentProfile.find({ userId: { $in: ids } }).lean(),
      CompanyProfile.find({ userId: { $in: ids } }).lean(),
    ]);
    const studentsByUser = new Map(studentProfiles.map((p) => [String(p.userId), p]));
    const companiesByUser = new Map(companyProfiles.map((p) => [String(p.userId), p]));
    const rows = users.map((u) => {
      const student = studentsByUser.get(String(u._id));
      const company = companiesByUser.get(String(u._id));
      return {
        id: String(u._id), fullName: u.fullName, email: u.email, phone: u.phone,
        role: u.role, enabled: u.enabled, createdAt: u.createdAt,
        student: student ? {
          institution: student.institution, schoolName: student.schoolName, schoolCode: student.schoolCode,
          province: student.province, district: student.district, admissionNumber: student.admissionNumber,
          educationLevel: student.educationLevel, trade: student.trade, department: student.department,
          section: student.section, specialization: student.specialization, academicYear: student.academicYear,
          verificationStatus: student.verificationStatus,
          studentIdDocument: student.studentIdDocumentFileId ? {
            fileId: String(student.studentIdDocumentFileId),
            url: `/api/files/${student.studentIdDocumentFileId}`,
            downloadUrl: `/api/files/${student.studentIdDocumentFileId}/download`,
          } : null,
        } : null,
        company: company ? {
          companyName: company.companyName, officialEmail: company.officialEmail, phone: company.phone,
          address: company.address, district: company.district, sector: company.sector,
          description: company.description, website: company.website,
          businessRegistrationNumber: company.businessRegistrationNumber,
          supportedTrades: company.supportedTrades, contactPerson: company.contactPerson,
          contactPosition: company.contactPosition, verificationStatus: company.verificationStatus,
          registrationDocument: company.registrationDocumentFileId ? {
            fileId: String(company.registrationDocumentFileId),
            url: `/api/files/${company.registrationDocumentFileId}`,
            downloadUrl: `/api/files/${company.registrationDocumentFileId}/download`,
          } : null,
          logo: company.logoFileId ? { fileId: String(company.logoFileId), url: `/api/files/${company.logoFileId}` } : null,
        } : null,
      };
    });
    res.json({ total: rows.length, limit, rows });
  } catch (err) { next(err); }
});

router.get("/users", ...adminOnly, async (req, res, next) => {
  try {
    const users = await User.find({}, { passwordHash: 0 }).sort({ createdAt: -1 }).limit(200).lean();
    res.json(users.map((u) => ({ id: u._id.toString(), fullName: u.fullName, email: u.email, phone: u.phone, role: u.role, enabled: u.enabled, createdAt: u.createdAt })));
  } catch (err) { next(err); }
});

router.patch("/users/:id/status", ...adminOnly, async (req, res, next) => {
  try {
    const enabled = !!req.body.enabled;
    const user = await User.findByIdAndUpdate(req.params.id, { enabled }, { new: true, projection: { passwordHash: 0 } });
    if (!user) return res.status(404).json({ message: "User not found" });
    await audit(req, {
      action: enabled ? "USER_ENABLED" : "USER_DISABLED",
      entityType: "User",
      entityId: user._id,
      after: { enabled },
      reason: req.body.reason,
    });
    res.json({ id: user._id.toString(), fullName: user.fullName, email: user.email, role: user.role, enabled: user.enabled });
  } catch (err) { next(err); }
});

// One-time bootstrap is only available when an operator explicitly configures
// ADMIN_BOOTSTRAP_SECRET in the deployment environment. Never expose a public
// first-admin creation endpoint in production.
router.post(
  "/bootstrap",
  [
    body("fullName").trim().isLength({ min: 2, max: 100 }),
    body("email").isEmail().normalizeEmail(),
    body("phone").trim().notEmpty(),
    body("password").isLength({ min: 12, max: 72 }),
    body("bootstrapSecret").isString().notEmpty(),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const crypto = require("crypto");
      const configuredSecret = process.env.ADMIN_BOOTSTRAP_SECRET;
      const suppliedSecret = String(req.body.bootstrapSecret || "");
      if (!configuredSecret || Buffer.byteLength(configuredSecret) !== Buffer.byteLength(suppliedSecret) ||
          !crypto.timingSafeEqual(Buffer.from(configuredSecret), Buffer.from(suppliedSecret))) {
        return res.status(404).json({ message: "Admin bootstrap is unavailable" });
      }
      const count = await User.countDocuments({ role: { $in: ["PLATFORM_ADMIN", "ADMIN"] } });
      if (count > 0) return res.status(403).json({ message: "Admin bootstrap is disabled: an admin already exists" });
      const { fullName, email, phone, password } = req.body;
      const normalizedEmail = email.trim().toLowerCase();
      const existing = await User.findOne({ $or: [{ email: normalizedEmail }, { phone: phone.trim() }] });
      if (existing) return res.status(409).json({ message: "Email or phone already registered" });
      const user = await User.create({ fullName: fullName.trim(), email: normalizedEmail, phone: phone.trim(), passwordHash: await bcrypt.hash(password, 12), role: "PLATFORM_ADMIN", enabled: true });
      await audit(req, { action: "ADMIN_BOOTSTRAPPED", entityType: "User", entityId: user._id, after: { email: normalizedEmail } });
      return res.status(201).json({ id: user._id.toString(), fullName: user.fullName, email: user.email, role: user.role });
    } catch (err) { return next(err); }
  }
);

router.get("/applications", ...adminOnly, async (req, res, next) => {
  try {
    const apps = await Application.find().sort({ createdAt: -1 }).limit(200).lean();
    const ids = apps.map((a) => a.internshipId).filter(Boolean);
    const internships = await Internship.find({ _id: { $in: ids } }, { title: 1, companyName: 1 }).lean();
    const byId = Object.fromEntries(internships.map((i) => [i._id.toString(), i]));
    
    // Get application documents for intro letters
    const appIds = apps.map((a) => a._id.toString());
    const appDocs = await require("../models/ApplicationDocument").find({ applicationId: { $in: appIds } }).lean();
    const docsByAppId = {};
    for (const doc of appDocs) {
      if (!docsByAppId[doc.applicationId]) docsByAppId[doc.applicationId] = [];
      docsByAppId[doc.applicationId].push(doc);
    }
    
    res.json(apps.map((a) => ({
      id: a._id.toString(),
      ...a,
      internship: byId[a.internshipId] || null,
      introLetter: a.introLetterFileId
        ? {
            fileId: a.introLetterFileId.toString(),
            url: `/api/files/${a.introLetterFileId}`,
            downloadUrl: `/api/files/${a.introLetterFileId}/download`,
            name: docsByAppId[a._id.toString()]?.find(d => d.type === "INTRODUCTION_LETTER")?.name || "Introduction letter",
            mimeType: docsByAppId[a._id.toString()]?.find(d => d.type === "INTRODUCTION_LETTER")?.mimeType || "application/pdf",
            size: docsByAppId[a._id.toString()]?.find(d => d.type === "INTRODUCTION_LETTER")?.size || 0,
          }
        : null,
    })));
  } catch (err) { next(err); }
});

router.get("/companies", ...adminOnly, async (req, res, next) => {
  try {
    const companies = await CompanyProfile.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json(companies.map((c) => ({
      id: c._id.toString(),
      companyName: c.companyName,
      officialEmail: c.officialEmail,
      phone: c.phone,
      sector: c.sector,
      district: c.district,
      logoUrl: c.logoFileId ? `/api/files/${c.logoFileId}` : c.logoUrl || null,
      verificationStatus: c.verificationStatus,
      businessRegistrationNumber: c.businessRegistrationNumber,
      createdAt: c.createdAt,
    })));
  } catch (err) { next(err); }
});

router.get("/verifications", ...adminOnly, async (req, res, next) => {
  try {
    const companies = await CompanyProfile.find({ verificationStatus: "PENDING_VERIFICATION" }).sort({ createdAt: -1 }).limit(200).lean();
    res.json(companies.map((c) => ({
      id: c._id.toString(),
      companyName: c.companyName,
      officialEmail: c.officialEmail,
      phone: c.phone,
      sector: c.sector,
      district: c.district,
      verificationStatus: c.verificationStatus,
      createdAt: c.createdAt,
    })));
  } catch (err) { next(err); }
});

router.patch("/verifications/:id", ...adminOnly, async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const allowed = ["APPROVED", "REJECTED", "PENDING_VERIFICATION", "INFO_REQUESTED"];
    if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid status" });
    const profile = await CompanyProfile.findByIdAndUpdate(req.params.id, { verificationStatus: status, verificationNotes: notes }, { new: true });
    if (profile) {
      await notifyAdmins({
        category: NOTIFICATION_CATEGORY.COMPANY_VERIFICATION,
        title: "Company verification updated",
        message: `${profile.companyName} verification set to ${status}.`,
        entityType: "CompanyProfile",
        entityId: profile._id,
      });
    }
    await audit(req, { action: "COMPANY_VERIFICATION_UPDATED", entityType: "CompanyProfile", entityId: req.params.id, after: { status, notes } });
    res.json(profile);
  } catch (err) { next(err); }
});

// ---- Student verification ----
router.get("/student-verifications", ...adminOnly, studentVerificationController.adminList);
router.get("/student-verifications/:id", ...adminOnly, studentVerificationController.adminDetail);
router.patch("/student-verifications/:id", ...adminOnly, studentVerificationController.adminDecide);

// ---- Company verification ----
router.get("/company-verifications", ...adminOnly, companyVerificationController.adminList);
router.get("/company-verifications/:id", ...adminOnly, companyVerificationController.adminDetail);
router.patch("/company-verifications/:id", ...adminOnly, companyVerificationController.adminDecide);

// ---- Payments ----
router.get("/payments", ...adminOnly, paymentAdminController.adminPayments);
router.get("/payments/:id", ...adminOnly, paymentAdminController.adminPaymentDetail);
router.patch("/payments/:id", ...adminOnly, paymentAdminController.adminPaymentDecide);

// ---- Subscriptions ----
router.get("/subscriptions", ...adminOnly, paymentAdminController.adminSubscriptions);
router.patch("/subscriptions/:id", ...adminOnly, paymentAdminController.adminSubscriptionAction);

// ---- Internships ----
router.get("/internships", ...adminOnly, async (req, res, next) => {
  try {
    const internships = await Internship.find().populate("trade").sort({ createdAt: -1 }).limit(300).lean();
    res.json(internships.map((i) => internshipController.toResponse(i)));
  } catch (err) { next(err); }
});
router.patch("/internships/:id", ...adminOnly, paymentAdminController.adminApproveInternship);

// ---- Schools ----
router.get("/schools", ...adminOnly, schoolController.adminList);
router.get("/schools/stats", ...adminOnly, schoolController.adminStats);
router.post("/schools", ...adminOnly, schoolController.adminCreate);
router.put("/schools/:id", ...adminOnly, schoolController.adminUpdate);
router.patch("/schools/:id/status", ...adminOnly, schoolController.adminStatus);
router.patch("/schools/:id/trades", ...adminOnly, schoolController.adminSetTrades);
router.get("/schools/:id/students", ...adminOnly, schoolController.adminStudents);
router.get("/schools/:id/export", ...adminOnly, schoolController.adminExport);
router.get("/students/export", ...adminOnly, schoolController.adminExport);
router.post("/schools/:id/rotate-code", ...adminOnly, schoolController.adminRotate);
router.delete("/schools/:id", ...adminOnly, schoolController.adminDelete);

// ---- Activity / reports ----
router.get("/recent-activity", ...adminOnly, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).populate("actorId", "fullName email role").lean();
    res.json(logs.map((l) => ({
      id: l._id.toString(),
      action: l.action,
      actor: l.actorId ? { id: l.actorId._id.toString(), fullName: l.actorId.fullName, role: l.actorId.role } : null,
      entityType: l.entityType,
      entityId: l.entityId,
      reason: l.reason,
      createdAt: l.createdAt,
    })));
  } catch (err) { next(err); }
});

router.get("/reports/summary", ...adminOnly, async (req, res, next) => {
  try {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("en", { month: "short" }), start: d });
    }
    const result = [];
    for (const m of months) {
      const end = new Date(m.start.getFullYear(), m.start.getMonth() + 1, 1);
      const [apps, internships, payments, students, companies] = await Promise.all([
        Application.countDocuments({ createdAt: { $gte: m.start, $lt: end } }),
        Internship.countDocuments({ createdAt: { $gte: m.start, $lt: end } }),
        Payment.countDocuments({ createdAt: { $gte: m.start, $lt: end } }),
        User.countDocuments({ role: "STUDENT", createdAt: { $gte: m.start, $lt: end } }),
        CompanyProfile.countDocuments({ createdAt: { $gte: m.start, $lt: end } }),
      ]);
      result.push({ month: m.label, applications: apps, internships, payments, students, companies });
    }
    res.json(result);
  } catch (err) { next(err); }
});

router.post("/reports/suspicious", ...adminOnly, async (req, res, next) => {
  try {
    const { userId, reason, conversationId } = req.body;
    if (!reason || !String(reason).trim()) return res.status(400).json({ message: "A description of the suspicious activity is required" });
    const target = userId || conversationId;
    if (!target) return res.status(400).json({ message: "userId or conversationId is required" });

    await audit(req, {
      action: "SUSPICIOUS_ACTIVITY_REPORT",
      entityType: userId ? "User" : "Conversation",
      entityId: target,
      after: { reason },
      reason,
    });

    const admins = await User.find({ role: { $in: ["PLATFORM_ADMIN", "ADMIN"] } }).select("_id").lean();
    for (const a of admins) {
      await Notification.create({
        userId: a._id,
        title: "Suspicious activity reported",
        message: String(reason).slice(0, 300),
        category: NOTIFICATION_CATEGORY.SUSPICIOUS_ACTIVITY_REPORT,
        entityType: userId ? "User" : "Conversation",
        entityId: target,
      });
    }
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

router.get("/reported", ...adminOnly, async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ action: "SUSPICIOUS_ACTIVITY_REPORT" }).sort({ createdAt: -1 }).limit(100).lean();
    res.json(logs.map((l) => ({ id: l._id.toString(), entityType: l.entityType, entityId: l.entityId, reason: l.reason, createdAt: l.createdAt, actor: l.actorId })));
  } catch (err) { next(err); }
});


const { reviewMetadata, safeText } = require("../services/verificationAssist");
router.post("/student-verifications/:id/assist", ...adminOnly, async (req, res, next) => {
  try {
    const verification = await StudentVerification.findById(req.params.id).populate("studentId").lean();
    if (!verification) return res.status(404).json({ message: "Student verification request not found" });
    const student = verification.studentId || {};
    const school = student.schoolId ? await School.findById(student.schoolId).select("name code active provinceName district institutionType").lean() : null;
    const admissionNumber = safeText(student.admissionNumber, 80);
    const duplicateCount = admissionNumber ? await StudentProfile.countDocuments({ admissionNumber, _id: { $ne: student._id } }) : 0;
    const checks = {
      schoolRecordFound: Boolean(school),
      schoolActive: Boolean(school && school.active !== false),
      schoolNameMatches: Boolean(school && safeText(school.name).toLowerCase() === safeText(student.schoolName || student.institution).toLowerCase()),
      admissionNumberPresent: Boolean(admissionNumber),
      duplicateAdmissionNumber: duplicateCount > 0,
      evidenceUploaded: Boolean(verification.documentFileId),
    };
    const ai = await reviewMetadata("student", {
      schoolName: safeText(student.schoolName || student.institution),
      schoolDistrict: safeText(student.district),
      schoolProvince: safeText(student.province),
      registeredSchoolType: safeText(school?.institutionType),
      educationLevel: safeText(student.educationLevel),
      studyArea: safeText(student.trade),
      localChecks: checks,
    });
    await audit(req, { action: "STUDENT_VERIFICATION_ASSISTED_REVIEW", entityType: "StudentVerification", entityId: verification._id, after: { checks, aiStatus: ai.status } });
    res.json({ checks, ai, notice: "Decision support only. Review the original evidence and confirm through the school before making a decision." });
  } catch (err) { next(err); }
});

router.post("/company-verifications/:id/assist", ...adminOnly, async (req, res, next) => {
  try {
    const verification = await CompanyVerification.findById(req.params.id).populate("companyId").lean();
    if (!verification) return res.status(404).json({ message: "Company verification request not found" });
    const company = verification.companyId || {};
    const registrationNumber = safeText(verification.snapshot?.businessRegistrationNumber || company.businessRegistrationNumber, 100);
    const duplicateCount = registrationNumber ? await CompanyProfile.countDocuments({ businessRegistrationNumber: registrationNumber, _id: { $ne: company._id } }) : 0;
    const checks = {
      registrationNumberPresent: Boolean(registrationNumber),
      registrationCertificateUploaded: Boolean(verification.registrationDocumentFileId),
      duplicateRegistrationNumber: duplicateCount > 0,
      officialEmailPresent: Boolean(company.officialEmail || verification.snapshot?.officialEmail),
      websiteProvided: Boolean(company.website || verification.snapshot?.website),
    };
    const ai = await reviewMetadata("company", {
      companyName: safeText(verification.snapshot?.companyName || company.companyName),
      district: safeText(verification.snapshot?.district || company.district),
      sector: safeText(verification.snapshot?.sector || company.sector),
      websiteProvided: checks.websiteProvided,
      officialEmailPresent: checks.officialEmailPresent,
      registrationNumberPresent: checks.registrationNumberPresent,
      localChecks: checks,
    });
    await audit(req, { action: "COMPANY_VERIFICATION_ASSISTED_REVIEW", entityType: "CompanyVerification", entityId: verification._id, after: { checks, aiStatus: ai.status } });
    res.json({ checks, ai, notice: "Decision support only. Confirm the registration number and certificate against an authoritative registry before making a decision." });
  } catch (err) { next(err); }
});

module.exports = router;