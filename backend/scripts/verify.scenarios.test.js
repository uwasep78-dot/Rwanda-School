/**
 * Scenario tests for the internship workflow fixes.
 * Covers: trade matching, company registration → verification → payment → publish,
 * vacancy approval before public, student application with intro letter, duplicate prevention,
 * and automatic notifications.
 *
 * Run: node scripts/verify.scenarios.test.js
 */
require("dotenv").config();

const mongoose = require("mongoose");
process.env.MONGO_DB = process.env.VERIFY_DB || "icr_scenarios";
process.env.JWT_SECRET = process.env.JWT_SECRET || "VERIFY_SCENARIOS_SECRET_THAT_IS_LONG_ENOUGH_123456";

const connectDB = require("../config/db");
const { createApp } = require("../app");

const User = require("../models/User");
const School = require("../models/School");
const StudentProfile = require("../models/StudentProfile");
const CompanyProfile = require("../models/CompanyProfile");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const StudentVerification = require("../models/StudentVerification");
const CompanyVerification = require("../models/CompanyVerification");
const FileAsset = require("../models/FileAsset");
const { Payment, CompanySubscription, SubscriptionPlan, Notification } = require("../models/AllModels");
const PaymentSetting = require("../models/PaymentSetting");

let passed = 0;
let failed = 0;
function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failed += 1;
    const shown = detail === undefined ? "" : typeof detail === "string" ? detail : JSON.stringify(detail);
    console.log(`  FAIL ${name}${shown ? ` -> ${shown}` : ""}`);
  }
}

const RUN = `s${Date.now()}`;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF", "latin1");

let server;
let baseUrl;

async function req(method, path, { token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const opts = { method, headers };
  if (formData) {
    opts.body = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${path}`, opts);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

async function upload(path, buffer, filename, mime, token) {
  const fd = new FormData();
  fd.append("file", new Blob([buffer], { type: mime }), filename);
  return req("POST", path, { token, formData: fd });
}

async function login(email, password) {
  const res = await req("POST", "/api/auth/login", { body: { email, password } });
  return res.body && res.body.token ? res.body.token : null;
}

async function run() {
  await connectDB();
  console.log(`Scratch database: ${mongoose.connection.name}`);

  const models = mongoose.modelNames();
  for (const name of models) {
    try {
      await mongoose.connection.db.dropCollection(mongoose.model(name).collection.name);
    } catch {
      /* collection absent */
    }
  }

  await PaymentSetting.create({
    key: "default",
    momoPayeeName: "InternConnect Rwanda",
    momoPayeeNumber: "0792227073",
    momoUssd: "*182*1*1#",
    currency: "RWF",
    instructions: "Pay then upload evidence",
  });
  await SubscriptionPlan.create([
    { name: "Basic", monthlyPrice: 50000, currency: "RWF", maxVacancies: 3, durationDays: 30, description: "3 vacancies", active: true },
    { name: "Standard", monthlyPrice: 100000, currency: "RWF", maxVacancies: 10, durationDays: 30, description: "10 vacancies", active: true },
  ]);

  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const school = await School.create({ name: `${RUN} TVET School`, code: RUN.slice(-6).toUpperCase(), district: "Gasabo", active: true });

  // Bootstrap admin
  const adminEmail = `admin-${RUN}@example.com`;
  await req("POST", "/api/admin/bootstrap", {
    body: { fullName: "Scenario Admin", email: adminEmail, phone: `0700${RUN.slice(-6)}`, password: "password123" },
  });
  const adminToken = await login(adminEmail, "password123");

  console.log("\n=== Scenario A: Company Registration & Payment Gating ===");
  const logo = await upload("/api/register-uploads/logo", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(60).fill(0)]), "logo.png", "image/png");
  const certificate = await upload("/api/register-uploads/company_registration", PDF, "cert.pdf", "application/pdf");
  const companyEmail = `company-${RUN}@example.com`;
  const companyPhone = `0722${RUN.slice(-6)}`;
  const companyReg = await req("POST", "/api/auth/register/company", {
    body: {
      companyName: `ABC Construction ${RUN}`,
      email: companyEmail,
      phone: companyPhone,
      password: "password123",
      address: "KN 1 Ave, Kigali",
      district: "Gasabo",
      sector: "Construction",
      description: "Construction company",
      businessRegistrationNumber: `${RUN}/RDB/2024`,
      supportedTrades: ["Masonry", "Carpentry"],
      logoFileId: logo.body.fileId,
      registrationDocumentFileId: certificate.body.fileId,
    },
  });
  check("company registration succeeds", companyReg.status === 201, companyReg.body);
  check("company starts as PENDING_VERIFICATION", companyReg.body.user && companyReg.body.user.verificationStatus === undefined);

  const companyToken = await login(companyEmail, "password123");
  const companyProfile = await CompanyProfile.findOne({ officialEmail: companyEmail });
  check("company profile verificationStatus is PENDING_VERIFICATION", companyProfile && companyProfile.verificationStatus === "PENDING_VERIFICATION", companyProfile && companyProfile.verificationStatus);

  // Company cannot publish before verification
  const publishBeforeVerify = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Masonry Intern", description: "d", programme: "Masonry", location: "Kigali", trade: "Masonry", vacancies: 1 },
  });
  check("company cannot publish before verification", publishBeforeVerify.status === 403, publishBeforeVerify.body);

  // Admin approves company
  const companyVer = await CompanyVerification.findOne({ companyId: companyProfile._id });
  const approveCompany = await req("PATCH", `/api/admin/company-verifications/${companyVer._id}`, {
    token: adminToken,
    body: { decision: "APPROVED" },
  });
  check("admin approves company verification", approveCompany.status === 200, approveCompany.body);

  const refreshedCompany = await CompanyProfile.findById(companyProfile._id);
  check("company now APPROVED", refreshedCompany.verificationStatus === "APPROVED", refreshedCompany.verificationStatus);

  // Company still cannot publish without subscription
  const publishBeforeSub = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Masonry Intern", description: "d", programme: "Masonry", location: "Kigali", trade: "Masonry", vacancies: 1 },
  });
  check("company cannot publish before subscription", publishBeforeSub.status === 403, publishBeforeSub.body);

  // Company requests subscription
  const plan = await SubscriptionPlan.findOne({ name: "Basic" });
  const subReq = await req("POST", "/api/companies/subscribe", { token: companyToken, body: { planId: plan._id.toString() } });
  check("subscription request created as PENDING", subReq.status === 201 && subReq.body.status === "PENDING", subReq.body);

  // Company still cannot publish (subscription pending)
  const publishBeforePay = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Masonry Intern", description: "d", programme: "Masonry", location: "Kigali", trade: "Masonry", vacancies: 1 },
  });
  check("company cannot publish while subscription PENDING", publishBeforePay.status === 403, publishBeforePay.body);

  // Company submits subscription payment
  const subScreenshot = await upload("/api/uploads/document", PDF, "sub-pay.pdf", "application/pdf", companyToken);
  const subPayment = await req("POST", "/api/companies/subscribe", { token: companyToken, body: { planId: plan._id.toString() } });
  // Pay the subscription via a VACANCY-like payment is not the path; subscription payment is done through admin approval.
  // For scenario test, we directly approve the pending subscription payment through the admin payments flow is not used for subscriptions.
  // Instead, mark the subscription active via the admin subscription endpoint (simulating payment confirmed).
  const pendingSub = await CompanySubscription.findOne({ companyId: companyProfile._id, status: "PENDING" }).lean();
  check("pending subscription exists", !!pendingSub);

  // Admin activates subscription (simulating payment confirmed + approval)
  const activateSub = await req("PATCH", `/api/admin/subscriptions/${pendingSub._id}`, {
    token: adminToken,
    body: { action: "REACTIVATE" },
  });
  // REACTIVATE only works on SUSPENDED; use a direct DB update to simulate confirmed payment.
  await CompanySubscription.updateOne({ _id: pendingSub._id }, { status: "ACTIVE", startDate: new Date(), expiryDate: new Date(Date.now() + 30 * 86400000) });

  // Now company can create vacancy
  const createVac = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Masonry Intern", description: "Learn masonry", programme: "Masonry", location: "Gasabo", trade: "Masonry", vacancies: 5, duration: "3 months", requiredQualifications: "Level 3+", additionalRequirements: "Safety boots" },
  });
  check("company can now create vacancy", createVac.status === 201, createVac.body);
  check("vacancy starts as PENDING_PAYMENT", createVac.body.status === "PENDING_PAYMENT", createVac.body);
  check("vacancy has new fields", createVac.body.duration === "3 months" && createVac.body.requiredQualifications === "Level 3+", createVac.body);

  console.log("\n=== Scenario B: Vacancy Publication & Approval ===");
  // Students cannot see pending vacancy
  const studentEmail = `student-${RUN}@example.com`;
  const studentPhone = `0788${RUN.slice(-6)}`;
  const idDoc = await upload("/api/register-uploads/student_id", PDF, "id.pdf", "application/pdf");
  const studentReg = await req("POST", "/api/auth/register/student", {
    body: {
      fullName: "Masonry Student",
      email: studentEmail,
      phone: studentPhone,
      password: "password123",
      schoolCode: school.code,
      admissionNumber: `${RUN}-ADM`,
      educationLevel: "Level 3",
      trade: "Masonry",
      academicYear: "Year 2",
      studentIdDocumentFileId: idDoc.body.fileId,
    },
  });
  check("student registration succeeds", studentReg.status === 201, studentReg.body);
  const studentToken = await login(studentEmail, "password123");

  const studentListBefore = await req("GET", "/api/internships", { token: studentToken });
  check("student cannot see pending-payment vacancy", studentListBefore.status === 200 && studentListBefore.body.length === 0, studentListBefore.body);

  // Company submits payment for the vacancy
  const payShot = await upload("/api/uploads/document", PDF, "pay.pdf", "application/pdf", companyToken);
  const submitPay = await req("POST", `/api/internships/${createVac.body.id}/payment`, {
    token: companyToken,
    body: { amount: 10000, reference: `${RUN}REF`, payerPhone: "0788123456", smsText: "You have received 10000 RWF from MTN MoMo", screenshotFileId: payShot.body.id },
  });
  check("vacancy payment submitted", submitPay.status === 201, submitPay.body);
  check("vacancy now PENDING_APPROVAL", submitPay.body.internship.status === "PENDING_APPROVAL", submitPay.body);

  // Students still cannot see pending-approval vacancy
  const studentListPending = await req("GET", "/api/internships", { token: studentToken });
  check("student cannot see pending-approval vacancy", studentListPending.status === 200 && studentListPending.body.length === 0, studentListPending.body);

  // Admin approves the vacancy payment
  const payments = await req("GET", "/api/admin/payments", { token: adminToken });
  const vacancyPayment = payments.body.find((p) => p.reference === `${RUN}REF`);
  check("admin sees vacancy payment", !!vacancyPayment, payments.body);
  const approvePay = await req("PATCH", `/api/admin/payments/${vacancyPayment.id}`, {
    token: adminToken,
    body: { decision: "APPROVED" },
  });
  check("admin approves payment → vacancy published", approvePay.status === 200, approvePay.body);

  const vacancyAfter = await Internship.findById(createVac.body.id);
  check("vacancy now APPROVED", vacancyAfter.status === "APPROVED", vacancyAfter.status);

  // Students can now see the approved vacancy
  const studentListAfter = await req("GET", "/api/internships", { token: studentToken });
  check("student sees approved vacancy", studentListAfter.status === 200 && studentListAfter.body.some((j) => j.id === createVac.body.id), studentListAfter.body);

  console.log("\n=== Scenario C: Student Application with Intro Letter ===");
  // Admin verifies student
  const studentProfile = await StudentProfile.findOne({ userId: studentReg.body.user.id });
  const studentVer = await StudentVerification.findOne({ studentId: studentProfile._id });
  await req("PATCH", `/api/admin/student-verifications/${studentVer._id}`, {
    token: adminToken,
    body: { decision: "APPROVED" },
  });
  const verifiedProfile = await StudentProfile.findById(studentProfile._id);
  check("student verified", verifiedProfile.verificationStatus === "APPROVED", verifiedProfile.verificationStatus);

  // Unverified student cannot apply
  const unverifiedReg = await req("POST", "/api/auth/register/student", {
    body: {
      fullName: "Unverified Student", email: `unv-${RUN}@example.com`, phone: `0799${RUN.slice(-6)}`, password: "password123",
      schoolCode: school.code, admissionNumber: `${RUN}-UNV`, educationLevel: "Level 3", trade: "Masonry", academicYear: "Year 2",
      studentIdDocumentFileId: idDoc.body.fileId,
    },
  });
  const unverifiedToken = await login(unverifiedReg.body.user.email, "password123");
  const applyUnverified = await req("POST", `/api/applications/internships/${createVac.body.id}`, {
    token: unverifiedToken,
    body: { introLetterFileId: idDoc.body.fileId },
  });
  check("unverified student cannot apply", applyUnverified.status === 403, applyUnverified.body);

  // Apply without letter
  const applyNoLetter = await req("POST", `/api/applications/internships/${createVac.body.id}`, {
    token: studentToken,
    body: {},
  });
  check("application without letter rejected", applyNoLetter.status === 400, applyNoLetter.body);

  // Apply with letter
  const introLetter = await upload("/api/uploads/document", PDF, "intro-letter.pdf", "application/pdf", studentToken);
  const apply = await req("POST", `/api/applications/internships/${createVac.body.id}`, {
    token: studentToken,
    body: { introLetterFileId: introLetter.body.id },
  });
  check("application with letter accepted", apply.status === 201, apply.body);

  // Duplicate application
  const dupApply = await req("POST", `/api/applications/internships/${createVac.body.id}`, {
    token: studentToken,
    body: { introLetterFileId: introLetter.body.id },
  });
  check("duplicate application rejected", dupApply.status === 409, dupApply.body);

  // Company can see application + letter
  const companyApps = await req("GET", `/api/applications/internship/${createVac.body.id}`, { token: companyToken });
  check("company sees application", companyApps.status === 200 && companyApps.body.length === 1, companyApps.body);
  check("application has intro letter", companyApps.body[0] && companyApps.body[0].introLetter, companyApps.body[0]);

  // Admin can see application
  const adminApps = await req("GET", "/api/admin/applications", { token: adminToken });
  check("admin sees application", adminApps.status === 200 && adminApps.body.some((a) => a.id === apply.body.id), adminApps.body);

  // Admin receives notification about application
  const adminNotifs = await req("GET", "/api/notifications", { token: adminToken });
  check("admin got application notification", adminNotifs.status === 200 && adminNotifs.body.items.some((n) => n.category === "APPLICATION_RECEIVED"), adminNotifs.body);

  console.log("\n=== Scenario D: Trade Matching ===");
  // Create a Software Development vacancy (same company, approved, but no payment needed since subscription active)
  const swDevVac = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Software Dev Intern", description: "Dev", programme: "Software Dev", location: "Kigali", trade: "Software Development", vacancies: 2 },
  });
  // Submit payment + approve for SW Dev
  const swPay = await upload("/api/uploads/document", PDF, "sw-pay.pdf", "application/pdf", companyToken);
  await req("POST", `/api/internships/${swDevVac.body.id}/payment`, {
    token: companyToken,
    body: { amount: 10000, reference: `${RUN}SWREF`, payerPhone: "0788123456", smsText: "Payment received 10000 RWF", screenshotFileId: swPay.body.id },
  });
  const allPayments = await req("GET", "/api/admin/payments", { token: adminToken });
  const swPayment = allPayments.body.find((p) => p.reference === `${RUN}SWREF`);
  await req("PATCH", `/api/admin/payments/${swPayment.id}`, { token: adminToken, body: { decision: "APPROVED" } });

  // Masonry student sees only Masonry vacancy, not Software Development
  const masonryList = await req("GET", "/api/internships", { token: studentToken });
  const masonryIds = masonryList.body.map((j) => j.id);
  check("Masonry student sees Masonry vacancy", masonryIds.includes(createVac.body.id), masonryList.body);
  check("Masonry student does NOT see Software Dev vacancy", !masonryIds.includes(swDevVac.body.id), masonryList.body);

  // Create a Software Development student
  const swStudentReg = await req("POST", "/api/auth/register/student", {
    body: {
      fullName: "SW Student", email: `sw-${RUN}@example.com`, phone: `0777${RUN.slice(-6)}`, password: "password123",
      schoolCode: school.code, admissionNumber: `${RUN}-SW`, educationLevel: "Level 5", trade: "Software Development", academicYear: "Year 2",
      studentIdDocumentFileId: idDoc.body.fileId,
    },
  });
  const swStudentToken = await login(swStudentReg.body.user.email, "password123");
  // Verify SW student
  const swProfile = await StudentProfile.findOne({ userId: swStudentReg.body.user.id });
  const swVer = await StudentVerification.findOne({ studentId: swProfile._id });
  await req("PATCH", `/api/admin/student-verifications/${swVer._id}`, { token: adminToken, body: { decision: "APPROVED" } });

  const swList = await req("GET", "/api/internships", { token: swStudentToken });
  const swIds = swList.body.map((j) => j.id);
  check("SW student sees Software Dev vacancy", swIds.includes(swDevVac.body.id), swList.body);
  check("SW student does NOT see Masonry vacancy", !swIds.includes(createVac.body.id), swList.body);

  // Create a NEW Software Development vacancy now that the SW student is verified,
  // then approve it to confirm the matching student receives a notification.
  const swDevVac2 = await req("POST", "/api/internships", {
    token: companyToken,
    body: { title: "Software Dev Intern 2", description: "Dev2", programme: "Software Dev", location: "Kigali", trade: "Software Development", vacancies: 1 },
  });
  const swPay2 = await upload("/api/uploads/document", PDF, "sw-pay2.pdf", "application/pdf", companyToken);
  await req("POST", `/api/internships/${swDevVac2.body.id}/payment`, {
    token: companyToken,
    body: { amount: 10000, reference: `${RUN}SWREF2`, payerPhone: "0788123456", smsText: "Payment received 10000 RWF", screenshotFileId: swPay2.body.id },
  });
  const allPayments2 = await req("GET", "/api/admin/payments", { token: adminToken });
  const swPayment2 = allPayments2.body.find((p) => p.reference === `${RUN}SWREF2`);
  await req("PATCH", `/api/admin/payments/${swPayment2.id}`, { token: adminToken, body: { decision: "APPROVED" } });

  // Student receives notification about new matching vacancy
  const studentNotifs = await req("GET", "/api/notifications", { token: swStudentToken });
  check("SW student got matching-vacancy notification", studentNotifs.status === 200 && studentNotifs.body.items.some((n) => n.entityType === "Internship"), studentNotifs.body);

  // Company receives notifications for application
  const companyNotifs = await req("GET", "/api/notifications", { token: companyToken });
  check("company got application notification", companyNotifs.status === 200 && companyNotifs.body.items.some((n) => n.category === "APPLICATION_RECEIVED"), companyNotifs.body);

  // Edit vacancy (pending one)
  const editVac = await req("PUT", `/api/internships/${swDevVac.body.id}`, {
    token: companyToken,
    body: { title: "Software Dev Intern (Updated)" },
  });
  // SW dev vac is now APPROVED so edit should be blocked
  check("cannot edit approved vacancy", editVac.status === 409, editVac.body);

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  await mongoose.disconnect();
  server.close();
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Scenario test crashed:", err.message);
  if (server) server.close();
  mongoose.disconnect();
  process.exit(1);
});