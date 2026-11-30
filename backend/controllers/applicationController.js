const Internship = require("../models/Internship");
const Application = require("../models/Application");
const ApplicationDocument = require("../models/ApplicationDocument");
const User = require("../models/User");
const CompanyProfile = require("../models/CompanyProfile");
const StudentProfile = require("../models/StudentProfile");
const FileAsset = require("../models/FileAsset");
const { audit } = require("../services/audit");
const { notify, notifyAdmins } = require("../services/notify");
const { NOTIFICATION_CATEGORY } = require("../config/constants");
const { HttpError, fileUrl } = require("../services/fileService");

const INTRODUCTION_MIME = ["application/pdf", "image/png", "image/jpeg"];

function documentDto(doc) {
  if (!doc) return null;
  return {
    id: doc._id ? doc._id.toString() : null,
    type: doc.type,
    fileId: doc.fileId ? doc.fileId.toString() : null,
    name: doc.name,
    size: doc.size,
    mimeType: doc.mimeType,
    uploadedAt: doc.uploadedAt,
    url: doc.fileId ? `/api/files/${doc.fileId}` : null,
    downloadUrl: doc.fileId ? `/api/files/${doc.fileId}/download` : null,
  };
}

function applicationDto(app) {
  const docs = (app.documents || []).map((d) => ({
    type: d.type,
    fileId: d.fileId ? d.fileId.toString() : null,
    name: d.name,
    size: d.size,
    mimeType: d.mimeType,
    uploadedAt: d.uploadedAt,
    url: d.fileId ? `/api/files/${d.fileId}` : null,
    downloadUrl: d.fileId ? `/api/files/${d.fileId}/download` : null,
  }));
  return {
    id: app._id.toString(),
    studentEmail: app.studentEmail,
    studentId: app.studentId ? app.studentId.toString() : null,
    internshipId: app.internshipId,
    status: app.status,
    coverLetter: app.coverLetter,
    skills: app.skills,
    phone: app.phone,
    message: app.message,
    introLetterFileId: app.introLetterFileId ? app.introLetterFileId.toString() : null,
    introLetter: docs.find((d) => d.type === "INTRODUCTION_LETTER") || null,
    documents: docs,
    verifiedSnapshot: app.verifiedSnapshot,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

async function resolveIntroLetter(fileId, user) {
  if (!fileId) throw new HttpError(400, "School internship introduction letter is required");
  const asset = await FileAsset.findById(fileId);
  if (!asset) throw new HttpError(400, "Uploaded introduction letter not found");
  if (String(asset.ownerId) !== String(user.id)) throw new HttpError(403, "Uploaded introduction letter belongs to another account");
  if (!INTRODUCTION_MIME.includes(asset.mimeType)) {
    throw new HttpError(400, "Introduction letter must be a PDF, JPG, JPEG or PNG file");
  }
  if (!["document", "introduction_letter"].includes(asset.category)) {
    throw new HttpError(400, "File must be uploaded as a document");
  }
  return asset;
}

const apply = async (req, res, next) => {
  try {
    const { internshipId } = req.params;

    const studentProfile = await StudentProfile.findOne({ userId: req.user.id });
    if (!studentProfile) return res.status(403).json({ message: "Complete your student profile before applying" });
    if (studentProfile.verificationStatus !== "APPROVED") {
      return res.status(403).json({ message: "Your student account must be verified before you can apply for internships", code: "STUDENT_NOT_VERIFIED" });
    }

    const internship = await Internship.findOne({ _id: internshipId, status: "APPROVED" });
    if (!internship) return res.status(404).json({ message: "Opportunity not found or not open for applications" });
    if (internship.deadline && new Date(internship.deadline) < new Date()) return res.status(400).json({ message: "Application deadline has passed" });
    if ((internship.filledVacancies || 0) >= (internship.vacancies || 1)) return res.status(400).json({ message: "No vacancies remaining" });

    const introLetter = await resolveIntroLetter(req.body.introLetterFileId || req.body.fileId, req.user);

    const exists = await Application.findOne({ studentEmail: req.user.email, internshipId });
    if (exists) return res.status(409).json({ message: "You have already applied to this opportunity" });

    let companyUserId = null;
    const companyProfile = await CompanyProfile.findOne({ _id: internship.companyId });
    if (companyProfile) companyUserId = companyProfile.userId;
    if (!companyUserId) {
      const companyUser = await User.findOne({ email: internship.companySupervisorEmail });
      if (companyUser) companyUserId = companyUser._id;
    }

    const application = await Application.create({
      studentEmail: req.user.email,
      studentId: req.user.id,
      companyUserId,
      internshipId,
      status: "SUBMITTED",
      coverLetter: req.body?.coverLetter || "",
      skills: req.body?.skills || "",
      phone: req.body?.phone || req.user.phone || "",
      message: req.body?.message || "",
      introLetterFileId: introLetter._id,
      documents: [
        {
          type: "INTRODUCTION_LETTER",
          fileId: introLetter._id,
          name: introLetter.originalName,
          size: introLetter.size,
          mimeType: introLetter.mimeType,
          uploadedAt: new Date(),
        },
      ],
      verifiedSnapshot: {
        trade: studentProfile.trade,
        institution: studentProfile.institution,
        educationLevel: studentProfile.educationLevel,
        admissionNumber: studentProfile.admissionNumber,
      },
    });

    await ApplicationDocument.create({
      applicationId: application._id,
      fileId: introLetter._id,
      type: "INTRODUCTION_LETTER",
      name: introLetter.originalName,
      size: introLetter.size,
      mimeType: introLetter.mimeType,
      uploadedBy: req.user.id,
    });

    await audit(req, {
      action: "APPLICATION_SUBMITTED",
      entityType: "Application",
      entityId: application._id,
      after: { internshipId, introLetter: introLetter.originalName },
    });

    if (companyUserId) {
      await notify(companyUserId, {
        category: NOTIFICATION_CATEGORY.APPLICATION_RECEIVED,
        title: "New internship application",
        message: `${req.user.fullName || req.user.email} applied for "${internship.title}".`,
        entityType: "Application",
        entityId: application._id,
      });
    }

    // Notify admins that a student submitted an application.
    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.APPLICATION_RECEIVED,
      title: "New student application",
      message: `${req.user.fullName || req.user.email} applied for "${internship.title}" at ${internship.companyName}.`,
      entityType: "Application",
      entityId: application._id,
    });

    res.status(201).json({ ...applicationDto(application), companyUserId: companyUserId ? companyUserId.toString() : null });
  } catch (err) {
    next(err);
  }
};

const mine = async (req, res, next) => {
  try {
    const applications = await Application.find({ studentEmail: req.user.email }).sort({ createdAt: -1 }).lean();
    const ids = applications.map((a) => a.internshipId).filter(Boolean);
    const internships = await Internship.find({ _id: { $in: ids } }, { title: 1, companyName: 1, location: 1, programme: 1, trade: 1 }).lean();
    const byId = Object.fromEntries(internships.map((i) => [i._id.toString(), i]));
    res.json(applications.map((a) => ({ ...applicationDto(a), internship: byId[a.internshipId] || null })));
  } catch (err) {
    next(err);
  }
};

async function canCompanySee(internship, user) {
  if (["PLATFORM_ADMIN", "ADMIN"].includes(user.role)) return true;
  if (internship.companySupervisorEmail === user.email) return true;
  const profile = await CompanyProfile.findOne({ userId: user.id }).select("_id").lean();
  if (profile && internship.companyId && String(internship.companyId) === String(profile._id)) return true;
  return false;
}

const forInternship = async (req, res, next) => {
  try {
    const internship = await Internship.findById(req.params.internshipId);
    if (!internship) return res.status(404).json({ message: "Internship not found" });
    if (!(await canCompanySee(internship, req.user))) return res.status(403).json({ message: "Forbidden" });

    const apps = await Application.find({ internshipId: req.params.internshipId }).sort({ createdAt: -1 }).lean();
    const studentIds = apps.map((a) => a.studentId).filter(Boolean);
    const profiles = await StudentProfile.find({ userId: { $in: studentIds } }).lean();
    const byUser = Object.fromEntries(profiles.map((p) => [p.userId.toString(), p]));

    res.json(
      apps.map((a) => {
        const dto = applicationDto(a);
        const sp = byUser[String(a.studentId)] || null;
        dto.student = sp
          ? {
              trade: sp.trade,
              institution: sp.institution,
              schoolName: sp.schoolName,
              educationLevel: sp.educationLevel,
              admissionNumber: sp.admissionNumber,
              academicYear: sp.academicYear,
              verificationStatus: sp.verificationStatus,
              section: sp.section,
              department: sp.department,
              specialization: sp.specialization,
            }
          : null;
        return dto;
      })
    );
  } catch (err) {
    next(err);
  }
};

const detail = async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id).lean();
    if (!application) return res.status(404).json({ message: "Application not found" });

    const isAdmin = ["PLATFORM_ADMIN", "ADMIN"].includes(req.user.role);
    const isStudent = String(application.studentId) === String(req.user.id) || application.studentEmail === req.user.email;
    if (!isAdmin && !isStudent) {
      const internship = await Internship.findById(application.internshipId);
      if (!internship || !(await canCompanySee(internship, req.user))) return res.status(403).json({ message: "Forbidden" });
    }

    const internship = await Internship.findById(application.internshipId).lean();
    const profile = await StudentProfile.findOne({ userId: application.studentId }).lean();
    const docs = await ApplicationDocument.find({ applicationId: application._id }).lean();

    res.json({
      ...applicationDto(application),
      internship: internship ? { id: internship._id.toString(), title: internship.title, companyName: internship.companyName, location: internship.location } : null,
      student: profile
        ? {
            id: profile._id.toString(),
            fullName: null,
            institution: profile.institution,
            schoolName: profile.schoolName,
            trade: profile.trade,
            educationLevel: profile.educationLevel,
            admissionNumber: profile.admissionNumber,
            academicYear: profile.academicYear,
            section: profile.section,
            department: profile.department,
            specialization: profile.specialization,
            verificationStatus: profile.verificationStatus,
          }
        : null,
      applicationDocuments: docs.map((d) => ({
        id: d._id.toString(),
        type: d.type,
        name: d.name,
        mimeType: d.mimeType,
        size: d.size,
        url: `/api/files/${d.fileId}`,
        downloadUrl: `/api/files/${d.fileId}/download`,
      })),
    });
  } catch (err) {
    next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const app = await Application.findById(req.params.id);
    if (!app) return res.status(404).json({ message: "Application not found" });
    const internship = await Internship.findById(app.internshipId);
    const isAdmin = ["PLATFORM_ADMIN", "ADMIN"].includes(req.user.role);
    if (!isAdmin && !(internship && (await canCompanySee(internship, req.user)))) return res.status(403).json({ message: "Forbidden" });

    const allowed = ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED", "WITHDRAWN"];
    const status = String(req.body.status || "").toUpperCase();
    if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid status" });

    const before = app.status;
    app.status = status;
    await app.save();

    if (app.studentId && before !== status) {
      await notify(app.studentId, {
        category: NOTIFICATION_CATEGORY.APPLICATION_STATUS,
        title: `Application ${status.toLowerCase()}`,
        message: `Your application for "${internship ? internship.title : "an internship"}" is now ${status.toLowerCase().replace(/_/g, " ")}.`,
        entityType: "Application",
        entityId: app._id,
      });
    }

    await audit(req, {
      action: "APPLICATION_STATUS_CHANGED",
      entityType: "Application",
      entityId: app._id,
      before: { status: before },
      after: { status },
      reason: req.body.reason,
    });

    res.json(applicationDto(app));
  } catch (err) {
    next(err);
  }
};

module.exports = { apply, mine, forInternship, detail, updateStatus, applicationDto, documentDto };