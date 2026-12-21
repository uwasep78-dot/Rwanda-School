const StudentProfile = require("../models/StudentProfile");
const StudentVerification = require("../models/StudentVerification");
const School = require("../models/School");
const FileAsset = require("../models/FileAsset");
const User = require("../models/User");
const { audit } = require("../services/audit");
const { notify, notifyAdmins } = require("../services/notify");
const { NOTIFICATION_CATEGORY, VERIFICATION_STATUS } = require("../config/constants");
const { HttpError, fileUrl } = require("../services/fileService");
const { assertOwnedFile } = require("./authController");

const SNAPSHOT_FIELDS = [
  "institution",
  "schoolId",
  "schoolName",
  "schoolCode",
  "province",
  "district",
  "admissionNumber",
  "educationLevel",
  "trade",
  "department",
  "section",
  "specialization",
  "academicYear",
];

function snapshotFrom(profile) {
  const snapshot = {};
  for (const f of SNAPSHOT_FIELDS) snapshot[f] = profile[f];
  return snapshot;
}

function serialiseVerification(v) {
  if (!v) return null;
  return {
    id: v._id.toString(),
    studentId: v.studentId ? v.studentId.toString() : null,
    userId: v.userId ? v.userId.toString() : null,
    status: v.status,
    submittedAt: v.submittedAt,
    reviewedAt: v.reviewedAt,
    decisionNotes: v.decisionNotes,
    requestedInfo: v.requestedInfo,
    snapshot: v.snapshot,
    document: v.documentFileId
      ? { fileId: v.documentFileId.toString(), url: `/api/files/${v.documentFileId}` }
      : null,
    history: v.history,
    createdAt: v.createdAt,
  };
}

const studentMe = async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });
    const verification = await StudentVerification.findOne({ studentId: profile._id }).sort({ createdAt: -1 });
    res.json({
      profile: {
        id: profile._id.toString(),
        institution: profile.institution,
        schoolId: profile.schoolId ? profile.schoolId.toString() : null,
        schoolName: profile.schoolName,
        schoolCode: profile.schoolCode,
        provinceId: profile.provinceId ? profile.provinceId.toString() : null,
        province: profile.province,
        districtId: profile.districtId ? profile.districtId.toString() : null,
        district: profile.district,
        admissionNumber: profile.admissionNumber,
        educationLevel: profile.educationLevel,
        trade: profile.trade,
        tradeId: profile.tradeId ? profile.tradeId.toString() : null,
        department: profile.department,
        section: profile.section,
        specialization: profile.specialization,
        academicYear: profile.academicYear,
        verificationStatus: profile.verificationStatus,
        verifiedAt: profile.verifiedAt,
        rejectionReason: profile.rejectionReason,
        requestedInfo: profile.requestedInfo,
        hasStudentIdDocument: !!profile.studentIdDocumentFileId,
      },
      verification: serialiseVerification(verification),
    });
  } catch (err) {
    next(err);
  }
};

const studentResubmit = async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: "Student profile not found" });

    const { studentIdDocumentFileId, schoolId, schoolName, admissionNumber, educationLevel, trade, department, section, specialization, academicYear, province, district } = req.body;

    if (schoolId) {
      const school = await School.findById(schoolId);
      if (!school || !school.active) return res.status(400).json({ message: "Invalid school" });
      profile.schoolId = school._id;
      profile.schoolName = school.name;
      profile.institution = school.name;
    }

    const idDocument = await assertOwnedFile(studentIdDocumentFileId || profile.studentIdDocumentFileId, req.user.id, "document");
    profile.studentIdDocumentFileId = idDocument._id;

    if (admissionNumber) profile.admissionNumber = String(admissionNumber).trim();
    if (educationLevel) profile.educationLevel = educationLevel;
    if (trade) profile.trade = trade;
    if (department !== undefined) profile.department = department;
    if (section !== undefined) profile.section = section;
    if (specialization !== undefined) profile.specialization = specialization;
    if (academicYear) profile.academicYear = academicYear;
    if (province !== undefined) profile.province = province;
    if (district !== undefined) profile.district = district;

    profile.verificationStatus = VERIFICATION_STATUS.PENDING;
    profile.rejectionReason = undefined;
    profile.requestedInfo = undefined;
    await profile.save();

    let verification = await StudentVerification.findOne({ studentId: profile._id }).sort({ createdAt: -1 });
    if (!verification) {
      verification = new StudentVerification({ studentId: profile._id, userId: profile.userId });
    }
    verification.documentFileId = idDocument._id;
    verification.snapshot = snapshotFrom(profile);
    verification.status = VERIFICATION_STATUS.PENDING;
    verification.submittedAt = new Date();
    verification.reviewedAt = undefined;
    verification.decisionNotes = undefined;
    verification.requestedInfo = undefined;
    verification.history = verification.history || [];
    verification.history.push({ status: VERIFICATION_STATUS.PENDING, notes: "Resubmitted for review", at: new Date() });
    await verification.save();

    await audit(req, {
      action: "STUDENT_VERIFICATION_RESUBMITTED",
      entityType: "StudentVerification",
      entityId: verification._id,
      after: { status: VERIFICATION_STATUS.PENDING },
    });

    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.STUDENT_VERIFICATION,
      title: "Student resubmitted verification",
      message: `${profile.schoolName || "A student"} resubmitted verification documents.`,
      entityType: "StudentVerification",
      entityId: verification._id,
    });

    res.json(serialiseVerification(verification));
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: "Admission number already registered" });
    next(err);
  }
};

const adminList = async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const filter = {};
    if (status && status !== "ALL") filter.status = String(status).toUpperCase();
    if (q && String(q).trim()) {
      const escaped = String(q).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = new RegExp(escaped, "i");
      filter.$or = ["snapshot.schoolName", "snapshot.institution", "snapshot.admissionNumber", "snapshot.district", "snapshot.province", "snapshot.trade"].map((field) => ({ [field]: match }));
    }
    const verifications = await StudentVerification.find(filter)
      .populate("studentId")
      .populate("userId", "fullName email phone role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    res.json(verifications.map((v) => ({
      ...serialiseVerification(v),
      student: v.studentId ? {
        id: v.studentId._id.toString(), institution: v.studentId.institution, schoolName: v.studentId.schoolName,
        schoolCode: v.studentId.schoolCode, province: v.studentId.province, district: v.studentId.district,
        admissionNumber: v.studentId.admissionNumber, educationLevel: v.studentId.educationLevel,
        trade: v.studentId.trade, academicYear: v.studentId.academicYear,
      } : null,
      user: v.userId ? { id: v.userId._id.toString(), fullName: v.userId.fullName, email: v.userId.email, phone: v.userId.phone } : null,
    })));
  } catch (err) { next(err); }
};
const adminDetail = async (req, res, next) => {
  try {
    const verification = await StudentVerification.findById(req.params.id).populate("studentId").populate("userId", "fullName email phone role").lean();
    if (!verification) return res.status(404).json({ message: "Verification request not found" });
    let document = null;
    if (verification.documentFileId) {
      const asset = await FileAsset.findById(verification.documentFileId).lean();
      if (asset) {
        document = {
          fileId: asset._id.toString(),
          name: asset.originalName,
          mimeType: asset.mimeType,
          size: asset.size,
          url: fileUrl(asset),
          downloadUrl: `/api/files/${asset._id}/download`,
        };
      }
    }
    res.json({
      ...serialiseVerification(verification),
      document,
      student: verification.studentId
        ? {
            id: verification.studentId._id.toString(),
            institution: verification.studentId.institution,
            schoolName: verification.studentId.schoolName,
            schoolCode: verification.studentId.schoolCode,
            province: verification.studentId.province,
            district: verification.studentId.district,
            admissionNumber: verification.studentId.admissionNumber,
            educationLevel: verification.studentId.educationLevel,
            trade: verification.studentId.trade,
            department: verification.studentId.department,
            section: verification.studentId.section,
            specialization: verification.studentId.specialization,
            academicYear: verification.studentId.academicYear,
          }
        : null,
      user: verification.userId
        ? { id: verification.userId._id.toString(), fullName: verification.userId.fullName, email: verification.userId.email, phone: verification.userId.phone }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

const adminDecide = async (req, res, next) => {
  try {
    const { decision, notes, requestedInfo } = req.body;
    const allowed = [VERIFICATION_STATUS.APPROVED, VERIFICATION_STATUS.REJECTED, VERIFICATION_STATUS.INFO_REQUESTED];
    if (!allowed.includes(decision)) return res.status(400).json({ message: "Invalid decision" });
    if (decision === VERIFICATION_STATUS.REJECTED && !String(notes || "").trim()) {
      return res.status(400).json({ message: "A rejection reason is required" });
    }

    const verification = await StudentVerification.findById(req.params.id);
    if (!verification) return res.status(404).json({ message: "Verification request not found" });
    const before = { status: verification.status };

    verification.status = decision;
    verification.reviewedBy = req.user.id;
    verification.reviewedAt = new Date();
    verification.decisionNotes = notes || "";
    verification.requestedInfo = decision === VERIFICATION_STATUS.INFO_REQUESTED ? requestedInfo || notes : undefined;
    verification.history = verification.history || [];
    verification.history.push({
      status: decision,
      notes: notes || "",
      requestedInfo: verification.requestedInfo,
      reviewedBy: req.user.id,
      at: new Date(),
    });
    await verification.save();

    const profile = await StudentProfile.findById(verification.studentId);
    if (profile) {
      profile.verificationStatus = decision;
      profile.verifiedBy = req.user.id;
      if (decision === VERIFICATION_STATUS.APPROVED) {
        profile.verifiedAt = new Date();
        profile.rejectionReason = undefined;
        profile.requestedInfo = undefined;
      } else if (decision === VERIFICATION_STATUS.REJECTED) {
        profile.rejectionReason = notes || "Verification rejected";
      } else if (decision === VERIFICATION_STATUS.INFO_REQUESTED) {
        profile.requestedInfo = requestedInfo || notes || "Additional information requested";
      }
      await profile.save();
    }

    await audit(req, {
      action: `STUDENT_VERIFICATION_${decision}`,
      entityType: "StudentVerification",
      entityId: verification._id,
      before,
      after: { status: decision, notes, requestedInfo: verification.requestedInfo },
      reason: notes,
    });

    const studentUser = await User.findById(verification.userId).select("fullName email").lean();
    const message =
      decision === VERIFICATION_STATUS.APPROVED
        ? "Your student verification was approved. You can now apply for internships."
        : decision === VERIFICATION_STATUS.REJECTED
        ? `Your student verification was rejected.${notes ? ` Reason: ${notes}` : ""}`
        : `Additional information is required to verify your account.${verification.requestedInfo ? ` Needed: ${verification.requestedInfo}` : ""}`;

    await notify(verification.userId, {
      category:
        decision === VERIFICATION_STATUS.APPROVED
          ? NOTIFICATION_CATEGORY.STUDENT_VERIFICATION
          : NOTIFICATION_CATEGORY.STUDENT_VERIFICATION,
      title: `Student verification ${decision.replace(/_/g, " ").toLowerCase()}`,
      message,
      entityType: "StudentVerification",
      entityId: verification._id,
    });

    res.json({ ...serialiseVerification(verification), student: studentUser });
  } catch (err) {
    next(err);
  }
};

module.exports = { studentMe, studentResubmit, adminList, adminDetail, adminDecide, serialiseVerification };