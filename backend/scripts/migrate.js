require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");

const User = require("../models/User");
const School = require("../models/School");
const StudentProfile = require("../models/StudentProfile");
const CompanyProfile = require("../models/CompanyProfile");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const StudentVerification = require("../models/StudentVerification");
const CompanyVerification = require("../models/CompanyVerification");
const PaymentSetting = require("../models/PaymentSetting");
const { SubscriptionPlan } = require("../models/AllModels");
const geoSeed = require("./seedGeo");

const DEFAULT_SCHOOLS = [
  { name: "IPRC Kigali", code: "IPRC-KGL", district: "Gasabo" },
  { name: "IPRC Huye", code: "IPRC-HYE", district: "Huye" },
  { name: "IPRC Musanze", code: "IPRC-MSZ", district: "Musanze" },
  { name: "Rwanda Polytechnic", code: "RPOLY", district: "Kicukiro" },
];

const PAYMENT_DEFAULTS = {
  key: "default",
  momoPayeeName: process.env.MOMO_PAYEE_NAME || "InternConnect Rwanda",
  momoPayeeNumber: process.env.MOMO_PAYEE_NUMBER || "0792227073",
  momoUssd: process.env.MOMO_USSD || "*182*1*1#",
  currency: process.env.MOMO_CURRENCY || "RWF",
  instructions:
    process.env.MOMO_INSTRUCTIONS ||
    "Pay the displayed amount from your MTN Mobile Money wallet, then upload the payment confirmation screenshot and the MTN SMS you received.",
};

async function backfillInternships() {
  const companies = await CompanyProfile.find({}, { userId: 1, officialEmail: 1, logoFileId: 1, _id: 1 }).lean();
  const byEmail = new Map();
  for (const c of companies) {
    if (c.officialEmail) byEmail.set(String(c.officialEmail).toLowerCase(), c);
  }
  const internships = await Internship.find({ companyId: { $exists: false } }).lean();
  let updated = 0;
  for (const i of internships) {
    const match = byEmail.get(String(i.companySupervisorEmail || "").toLowerCase());
    if (!match) continue;
    await Internship.updateOne(
      { _id: i._id },
      { $set: { companyId: match._id, logoFileId: match.logoFileId || undefined } }
    );
    updated += 1;
  }
  return { scanned: internships.length, updated };
}

async function backfillApplications() {
  const applications = await Application.find({ studentId: { $exists: false } }).lean();
  let updated = 0;
  for (const a of applications) {
    const user = await User.findOne({ email: String(a.studentEmail || "").toLowerCase() }).select("_id").lean();
    if (!user) continue;
    await Application.updateOne({ _id: a._id }, { $set: { studentId: user._id } });
    updated += 1;
  }
  return { scanned: applications.length, updated };
}

async function ensureStudentVerifications() {
  const profiles = await StudentProfile.find({ verificationStatus: { $exists: false } }).lean();
  let updated = 0;
  for (const p of profiles) {
    await StudentProfile.updateOne({ _id: p._id }, { $set: { verificationStatus: "PENDING" } });
    await StudentVerification.updateOne(
      { studentId: p._id, userId: p.userId },
      {
        $setOnInsert: {
          studentId: p._id,
          userId: p.userId,
          status: "PENDING",
          submittedAt: new Date(),
          snapshot: {
            institution: p.institution,
            schoolId: p.schoolId,
            schoolName: p.schoolName,
            admissionNumber: p.admissionNumber,
            educationLevel: p.educationLevel,
            trade: p.trade,
            department: p.department,
            section: p.section,
            specialization: p.specialization,
            academicYear: p.academicYear,
          },
        },
      },
      { upsert: true }
    );
    updated += 1;
  }
  return { scanned: profiles.length, updated };
}

async function ensureCompanyVerifications() {
  const companies = await CompanyProfile.find().lean();
  let created = 0;
  for (const c of companies) {
    const res = await CompanyVerification.updateOne(
      { companyId: c._id, userId: c.userId },
      {
        $setOnInsert: {
          companyId: c._id,
          userId: c.userId,
          logoFileId: c.logoFileId,
          registrationDocumentFileId: c.registrationDocumentFileId,
          status: "PENDING",
          submittedAt: new Date(),
          snapshot: {
            companyName: c.companyName,
            officialEmail: c.officialEmail,
            phone: c.phone,
            address: c.address,
            district: c.district,
            sector: c.sector,
            description: c.description,
            website: c.website,
            businessRegistrationNumber: c.businessRegistrationNumber,
            supportedTrades: c.supportedTrades,
            contactPerson: c.contactPerson,
            contactPosition: c.contactPosition,
          },
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount) created += 1;
  }
  return { scanned: companies.length, created };
}

async function ensureSchools() {
  let created = 0;
  for (const s of DEFAULT_SCHOOLS) {
    const res = await School.updateOne(
      { name: s.name },
      { $setOnInsert: { name: s.name, code: s.code, district: s.district, active: true } },
      { upsert: true }
    );
    if (res.upsertedCount) created += 1;
  }
  return { created };
}

async function ensurePaymentSetting() {
  await PaymentSetting.updateOne({ key: "default" }, { $setOnInsert: PAYMENT_DEFAULTS }, { upsert: true });
  const setting = await PaymentSetting.findOne({ key: "default" }).lean();
  return setting;
}

async function ensurePlans() {
  const plans = [
    { name: "Starter", monthlyPrice: 10000, currency: "RWF", maxVacancies: 10, durationDays: 30, description: "Post up to 10 positions for 30 days", active: true },
    { name: "Standard", monthlyPrice: 15000, currency: "RWF", maxVacancies: 20, durationDays: 30, description: "Post up to 20 positions for 30 days", active: true },
    { name: "Premium", monthlyPrice: 20000, currency: "RWF", maxVacancies: 30, durationDays: 30, description: "Post up to 30 positions for 30 days", active: true },
  ];
  const names = plans.map((plan) => plan.name);
  const deactivated = await SubscriptionPlan.updateMany(
    { name: { $nin: names }, active: true },
    { $set: { active: false } }
  );
  let updated = 0;
  for (const plan of plans) {
    await SubscriptionPlan.updateOne(
      { name: plan.name },
      { $set: plan },
      { upsert: true }
    );
    updated += 1;
  }
  return { updated, deactivated: deactivated.modifiedCount || 0 };
}

async function run() {
  await connectDB();
  const summary = {};
  summary.schools = await ensureSchools();
  summary.plans = await ensurePlans();
  summary.paymentSetting = await ensurePaymentSetting();
  summary.internships = await backfillInternships();
  summary.applications = await backfillApplications();
  summary.studentVerifications = await ensureStudentVerifications();
  summary.companyVerifications = await ensureCompanyVerifications();
  // Seed provinces/districts/TVET schools (idempotent)
  const provinceRes = await geoSeed.seedProvinces();
  const districtRes = await geoSeed.seedDistricts(provinceRes.ids);
  const tradeRes = await geoSeed.seedTrades();
  const schoolRes = await geoSeed.seedSchools(provinceRes.ids, districtRes.ids, tradeRes.ids);
  summary.geo = {
    provinces: provinceRes.total,
    districts: districtRes.total,
    trades: tradeRes.total,
    schools: schoolRes,
  };
  console.log("Migration summary:", JSON.stringify(summary, null, 2));
  await mongoose.disconnect();
}

if (require.main === module) {
  run().catch((err) => {
    console.error("Migration failed:", err.message);
    process.exit(1);
  });
}

module.exports = {
  run,
  DEFAULT_SCHOOLS,
  PAYMENT_DEFAULTS,
  backfillInternships,
  backfillApplications,
  ensureStudentVerifications,
  ensureCompanyVerifications,
  ensureSchools,
  ensurePaymentSetting,
  ensurePlans,
};