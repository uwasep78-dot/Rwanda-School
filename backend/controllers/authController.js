const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body } = require("express-validator");
const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");
const CompanyProfile = require("../models/CompanyProfile");
const School = require("../models/School");
const Province = require("../models/Province");
const District = require("../models/District");
const Trade = require("../models/Trade");
const StudentVerification = require("../models/StudentVerification");
const CompanyVerification = require("../models/CompanyVerification");
const PaymentSetting = require("../models/PaymentSetting");
const FileAsset = require("../models/FileAsset");
const Notification = require("../models/AllModels").Notification;
const { SubscriptionPlan, CompanySubscription } = require("../models/AllModels");
const { audit } = require("../services/audit");
const { notifyAdmins } = require("../services/notify");
const { NOTIFICATION_CATEGORY } = require("../config/constants");
const { assertActiveSubscription } = require("../services/planAccess");
const { HttpError, fileUrl } = require("../services/fileService");

const EDUCATION_LEVELS = ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"];

const registerValidation = [
  body("fullName").trim().isLength({ min: 2, max: 100 }).withMessage("Full name must be 2-100 characters"),
  body("email").trim().isEmail().withMessage("A valid email address is required").isLength({ max: 254 }).normalizeEmail(),
  body("phone").trim().matches(/^\+?[0-9()\s-]{7,20}$/).withMessage("Enter a valid phone number (7-20 characters)"),
  body("password").isString().isLength({ min: 8, max: 72 }).withMessage("Password must be 8-72 characters"),
  body("schoolCode").trim().isLength({ min: 3, max: 32 }).withMessage("School verification code must be 3-32 characters"),
  body("admissionNumber").trim().isLength({ min: 2, max: 80 }).withMessage("Student registration / admission number must be 2-80 characters"),
  body("educationLevel").trim().isIn(EDUCATION_LEVELS).withMessage("Select a valid education level"),
  body("trade").trim().isLength({ min: 2, max: 100 }).withMessage("Trade / combination must be 2-100 characters"),
  body("tradeId").optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage("Invalid trade selection"),
  body("provinceId").optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage("Invalid province selection"),
  body("districtId").optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage("Invalid district selection"),
  body("photoFileId").optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage("Invalid photo upload"),
  body("studentIdDocumentFileId").isMongoId().withMessage("A valid student ID document upload is required"),
  body("academicYear").optional({ checkFalsy: true }).trim().isLength({ min: 4, max: 20 }).withMessage("Academic year must be 4-20 characters"),
];

const companyRegisterValidation = [
  body("companyName").trim().isLength({ min: 2, max: 120 }).withMessage("Company name must be 2-120 characters"),
  body("email").trim().isEmail().withMessage("A valid email address is required").isLength({ max: 254 }).normalizeEmail(),
  body("phone").trim().matches(/^\+?[0-9()\s-]{7,20}$/).withMessage("Enter a valid phone number (7-20 characters)"),
  body("password").isString().isLength({ min: 8, max: 72 }).withMessage("Password must be 8-72 characters"),
  body("address").optional({ checkFalsy: true }).trim().isLength({ min: 3, max: 250 }).withMessage("Address must be 3-250 characters"),
  body("description").optional({ checkFalsy: true }).trim().isLength({ min: 20, max: 2000 }).withMessage("Company description must be 20-2000 characters"),
  body("businessRegistrationNumber").trim().isLength({ min: 2, max: 100 }).withMessage("Business registration number must be 2-100 characters"),
  body("logoFileId").optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage("Invalid company logo upload"),
  body("registrationDocumentFileId").isMongoId().withMessage("A valid registration certificate upload is required"),
];

const loginValidation = [
  body("email").trim().isEmail().withMessage("A valid email address is required").isLength({ max: 254 }).normalizeEmail(),
  body("password").isString().notEmpty().withMessage("Password is required"),
];

const tokenFor = (user) =>
  jwt.sign(
    { sub: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: `${parseInt(process.env.JWT_EXPIRATION_MS || 86400000, 10)}ms` }
  );

const userPayload = (user) => ({
  id: user._id.toString(),
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
});

async function assertOwnedFile(fileId, userId, category) {
  if (!fileId) throw new HttpError(400, "A document upload is required");
  const asset = await FileAsset.findById(fileId);
  if (!asset) throw new HttpError(400, "Uploaded document not found");
  if (userId && String(asset.ownerId) !== String(userId)) throw new HttpError(403, "Uploaded document belongs to another account");

  const accepted = {
    document: ["document", "student_id", "company_registration", "introduction_letter"],
    logo: ["logo"],
    company_registration: ["company_registration", "document"],
    photo: ["photo"],
  };
  const allowed = accepted[category] || [category];
  if (category && !allowed.includes(asset.category)) {
    throw new HttpError(400, `Document must be uploaded as ${category.replace(/_/g, " ")}`);
  }
  return asset;
}

const registerStudent = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phone,
      password,
      schoolId,
      schoolName,
      schoolCode,
      admissionNumber,
      educationLevel,
      trade,
      tradeId,
      department,
      section,
      specialization,
      academicYear,
      provinceId,
      districtId,
      photoFileId,
      studentIdDocumentFileId,
    } = req.body;

    const code = String(schoolCode || "").trim().toUpperCase();
    const school = await School.findOne({ code, active: true });
    if (!school) return res.status(400).json({ message: "Invalid or inactive school verification code" });

    // Derive province/district from the school (the cascading form sets these, but
    // the school record is the source of truth).
    const derivedProvinceId = school.provinceId || provinceId;
    const derivedDistrictId = school.districtId || districtId;
    const derivedProvince = school.provinceName || null;
    const derivedDistrict = school.district || null;

    // Validate trade against the school's configured trades when the school has any
// (TVET-configured). Legacy schools with no trade list accept any trade string.
    const schoolTrades = (school.trades || []).map((t) => ({ id: t.tradeId ? t.tradeId.toString() : null, name: t.name }));
    let matchedTrade;
    if (schoolTrades.length > 0) {
      matchedTrade = schoolTrades.find((t) => (tradeId && String(t.id) === String(tradeId)) || (trade && t.name === trade));
      if (!matchedTrade) {
        return res.status(400).json({ message: "Selected trade is not offered by this school" });
      }
    } else {
      matchedTrade = { id: null, name: trade };
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email is already registered" });
    }
    if (await User.findOne({ phone: phone.trim() })) {
      return res.status(409).json({ message: "Phone number is already registered" });
    }

    const idDocument = await assertOwnedFile(studentIdDocumentFileId, req.user ? req.user.id : null, "document");
    let photoAsset = null;
    if (photoFileId) {
      try {
        photoAsset = await assertOwnedFile(photoFileId, req.user ? req.user.id : null, "photo");
      } catch (e) {
        photoAsset = null; // photo is optional; ignore if missing
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ fullName: fullName.trim(), email: normalizedEmail, phone: phone.trim(), passwordHash, role: "STUDENT" });

    const profile = await StudentProfile.create({
      userId: user._id,
      institution: school.name,
      schoolId: school._id,
      schoolName: school.name,
      schoolCode: code,
      provinceId: derivedProvinceId,
      province: derivedProvince,
      districtId: derivedDistrictId,
      district: derivedDistrict,
      admissionNumber: String(admissionNumber).trim(),
      educationLevel,
      trade: matchedTrade.name,
      tradeId: matchedTrade.id ? matchedTrade.id : undefined,
      department,
      section,
      specialization,
      academicYear,
      studentIdDocumentFileId: idDocument._id,
      verificationStatus: "PENDING",
    });

    await StudentVerification.create({
      studentId: profile._id,
      userId: user._id,
      documentFileId: idDocument._id,
      status: "PENDING",
      submittedAt: new Date(),
      snapshot: {
        institution: school.name,
        schoolId: school._id,
        schoolName: school.name,
        schoolCode: code,
        province: derivedProvince,
        district: derivedDistrict,
        admissionNumber: profile.admissionNumber,
        educationLevel,
        trade: matchedTrade.name,
        department,
        section,
        specialization,
        academicYear,
      },
    });

    await audit(req, {
      action: "STUDENT_REGISTERED",
      entityType: "User",
      entityId: user._id,
      after: { email: normalizedEmail, school: school.name, admissionNumber: profile.admissionNumber },
    });

    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.STUDENT_VERIFICATION,
      title: "New student verification request",
      message: `${user.fullName} (${school.name}) submitted verification documents.`,
      entityType: "StudentVerification",
      entityId: profile._id,
    });

    res.status(201).json({ token: tokenFor(user), user: userPayload(user), verificationStatus: "PENDING" });
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: "Admission number already registered" });
    next(err);
  }
};

const registerCompany = async (req, res, next) => {
  try {
    const {
      companyName,
      email,
      phone,
      password,
      address,
      district,
      sector,
      description,
      website,
      contactPerson,
      contactPosition,
      businessRegistrationNumber,
      supportedTrades,
      logoFileId,
      registrationDocumentFileId,
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email is already registered" });
    }
    if (await User.findOne({ phone: phone.trim() })) {
      return res.status(409).json({ message: "Phone number is already registered" });
    }

    const logo = logoFileId ? await assertOwnedFile(logoFileId, req.user ? req.user.id : null, "logo") : null;
    const certificate = await assertOwnedFile(registrationDocumentFileId, req.user ? req.user.id : null, "company_registration");

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ fullName: companyName.trim(), email: normalizedEmail, phone: phone.trim(), passwordHash, role: "COMPANY_SUPERVISOR" });

    const profile = await CompanyProfile.create({
      userId: user._id,
      companyName: companyName.trim(),
      officialEmail: normalizedEmail,
      phone: phone.trim(),
      address,
      district,
      sector,
      description,
      website,
      contactPerson,
      contactPosition,
      businessRegistrationNumber,
      supportedTrades: Array.isArray(supportedTrades) ? supportedTrades : [],
      logoFileId: logo ? logo._id : undefined,
      logoUrl: logo ? require("../services/fileService").fileUrl(logo) : null,
      registrationDocumentFileId: certificate._id,
      verificationStatus: "PENDING_VERIFICATION",
    });

    await CompanyVerification.create({
      companyId: profile._id,
      userId: user._id,
      logoFileId: logo ? logo._id : undefined,
      registrationDocumentFileId: certificate._id,
      status: "PENDING",
      submittedAt: new Date(),
      snapshot: {
        companyName: profile.companyName,
        officialEmail: profile.officialEmail,
        phone: profile.phone,
        address: profile.address,
        district: profile.district,
        sector: profile.sector,
        description: profile.description,
        website: profile.website,
        businessRegistrationNumber: profile.businessRegistrationNumber,
        supportedTrades: profile.supportedTrades,
        contactPerson: profile.contactPerson,
        contactPosition: profile.contactPosition,
      },
    });

    await audit(req, {
      action: "COMPANY_REGISTERED",
      entityType: "CompanyProfile",
      entityId: profile._id,
      after: { companyName: profile.companyName, email: normalizedEmail },
    });

    await notifyAdmins({
      category: NOTIFICATION_CATEGORY.COMPANY_REGISTRATION,
      title: "New company registration",
      message: `${profile.companyName} registered and submitted verification documents.`,
      entityType: "CompanyVerification",
      entityId: profile._id,
    });

    res.status(201).json({ token: tokenFor(user), user: userPayload(user), companyId: profile._id.toString() });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.enabled) {
      console.info("[auth.login] outcome=account_unavailable");
      return res.status(401).json({ message: "Invalid email or password" });
    }
    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      console.info("[auth.login] outcome=password_mismatch");
      return res.status(401).json({ message: "Invalid email or password" });
    }
    const token = tokenFor(user);
    console.info("[auth.login] outcome=success");
    return res.json({ token, user: userPayload(user) });
  } catch (err) {
    console.error("[auth.login] outcome=server_error", err?.name || "Error");
    next(err);
  }
};

let googleSigningKeys = null;
let googleSigningKeysExpiry = 0;

async function googleLogin(req, res, next) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const credential = req.body && req.body.credential;
    if (!clientId) return res.status(503).json({ message: "Google sign-in is not configured yet." });
    if (typeof credential !== "string" || credential.length > 10000) {
      return res.status(400).json({ message: "A valid Google credential is required." });
    }

    const decoded = jwt.decode(credential, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid || decoded.header.alg !== "RS256") {
      return res.status(401).json({ message: "Google sign-in could not be verified." });
    }

    if (!googleSigningKeys || Date.now() >= googleSigningKeysExpiry) {
      const response = await fetch("https://www.googleapis.com/oauth2/v3/certs");
      if (!response.ok) throw new Error("Google signing keys could not be loaded");
      const body = await response.json();
      googleSigningKeys = body.keys || [];
      const cacheControl = response.headers.get("cache-control") || "";
      const maxAge = Number((cacheControl.match(/max-age=(\d+)/) || [])[1] || 3600);
      googleSigningKeysExpiry = Date.now() + Math.min(maxAge, 86400) * 1000;
    }

    const jwk = googleSigningKeys.find((key) => key.kid === decoded.header.kid && key.kty === "RSA");
    if (!jwk) return res.status(401).json({ message: "Google sign-in credential has expired. Please try again." });

    const publicKey = require("crypto").createPublicKey({ key: jwk, format: "jwk" });
    const claims = jwt.verify(credential, publicKey, {
      algorithms: ["RS256"],
      audience: clientId,
      issuer: ["accounts.google.com", "https://accounts.google.com"],
    });

    const email = String(claims.email || "").trim().toLowerCase();
    const isGmail = email.endsWith("@gmail.com");
    const isWorkspace = typeof claims.hd === "string" && claims.hd.length > 0;
    if (!email || claims.email_verified !== true || (!isGmail && !isWorkspace)) {
      return res.status(403).json({ message: "Use a verified Gmail or Google Workspace account to continue." });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "No Rwanda School account matches this Google email. Complete student or company registration first, then sign in with Google." });
    }
    if (!user.enabled) return res.status(403).json({ message: "This account is currently disabled. Contact the school platform administrator." });

    return res.json({ token: tokenFor(user), user: userPayload(user) });
  } catch (err) {
    if (err && (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError")) {
      return res.status(401).json({ message: "Google sign-in credential is invalid or expired. Please try again." });
    }
    next(err);
  }
}

const me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const payload = userPayload(user);

    if (user.role === "STUDENT") {
      const profile = await StudentProfile.findOne({ userId: user._id }).lean();
      if (profile) {
        payload.verificationStatus = profile.verificationStatus;
        payload.schoolName = profile.schoolName;
        payload.schoolCode = profile.schoolCode;
        payload.trade = profile.trade;
        payload.educationLevel = profile.educationLevel;
        payload.province = profile.province;
        payload.district = profile.district;
        payload.admissionNumber = profile.admissionNumber;
      }
    }

    if (user.role === "COMPANY_SUPERVISOR") {
      const profile = await CompanyProfile.findOne({ userId: user._id }).lean();
      if (profile) {
        payload.companyId = profile._id.toString();
        payload.companyName = profile.companyName;
        payload.verificationStatus = profile.verificationStatus;
        payload.logoUrl = profile.logoUrl || null;
        const sub = await assertActiveSubscription(profile._id);
        payload.hasActiveSubscription = sub.ok;
        payload.subscriptionStatus = sub.subscription ? sub.subscription.status : null;
      }
    }

    const unread = await require("../models/AllModels").Notification.countDocuments({ userId: user._id, read: false });
    payload.unreadNotifications = unread;
    res.json(payload);
  } catch (err) {
    next(err);
  }
};

const paymentConfig = async (req, res, next) => {
  try {
    const setting = await PaymentSetting.getSingleton();
    const plans = await SubscriptionPlan.find({ active: true }).sort({ monthlyPrice: 1 }).lean();
    res.json({
      payeeName: setting.momoPayeeName,
      payeeNumber: setting.momoPayeeNumber,
      ussd: setting.momoUssd,
      currency: setting.currency,
      instructions: setting.instructions,
      plans,
    });
  } catch (err) {
    next(err);
  }
};


const crypto = require("crypto");

async function requestPasswordReset(req, res, next) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
      return res.status(503).json({ message: "Password reset email is not configured yet. Please contact the platform administrator." });
    }

    const user = await User.findOne({ email, enabled: true, role: { $in: ["STUDENT", "COMPANY_SUPERVISOR", "PLATFORM_ADMIN", "ADMIN"] } });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      const baseUrl = String(process.env.APP_BASE_URL || process.env.CLIENT_ORIGIN || "https://rwanda-interconnect.web.app");
      const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
      const resetUrl = `${normalizedBaseUrl}/forgot-password?token=${rawToken}`;
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env.MAIL_FROM,
            to: [user.email],
            subject: "Reset your InternConnect Rwanda password",
            html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#14243b"><h2>Password reset request</h2><p>We received a request to reset the password for your InternConnect Rwanda account.</p><p><a href="${resetUrl}" style="display:inline-block;background:#1d6fe0;color:#fff;text-decoration:none;padding:13px 20px;border-radius:8px">Reset password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request this, you can ignore this email.</p></div>`,
            text: `Reset your InternConnect Rwanda password: ${resetUrl}\nThis link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.`,
          }),
        });
        if (!response.ok) {
          const detail = await response.text();
          console.error("[auth.password-reset] email delivery failed", response.status, detail.slice(0, 300));
        }
      } catch (deliveryError) {
        console.error("[auth.password-reset] email delivery unavailable", deliveryError?.name || "Error");
      }
    }

    return res.json({ message: "If an account matches that email, a password reset link will be sent shortly." });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "This reset link is invalid or has expired. Request a new one." });
    }
    if (typeof password !== "string" || password.length < 12 || password.length > 72) {
      return res.status(400).json({ message: "Choose a password between 12 and 72 characters." });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      enabled: true,
    }).select("+passwordResetTokenHash +passwordResetExpiresAt");
    if (!user) return res.status(400).json({ message: "This reset link is invalid or has expired. Request a new one." });

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    return res.json({ message: "Your password has been updated. You can now sign in." });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerValidation,
  companyRegisterValidation,
  loginValidation,
  requestPasswordReset,
  resetPassword,
  registerStudent,
  registerCompany,
  login,
  googleLogin,
  me,
  paymentConfig,
  assertOwnedFile,
};