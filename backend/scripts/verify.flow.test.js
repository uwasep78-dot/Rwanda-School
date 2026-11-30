require("dotenv").config();
const mongoose = require("mongoose");

process.env.MONGO_DB = process.env.VERIFY_DB || "icr_verify";
process.env.JWT_SECRET = process.env.JWT_SECRET || "VERIFY_FLOW_SECRET_THAT_IS_LONG_ENOUGH_1234567890";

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
const AuditLog = require("../models/AuditLog");
const { Payment, CompanySubscription, SubscriptionPlan, Message, Conversation, Notification } = require("../models/AllModels");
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

const RUN = `v${Date.now()}`;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF", "latin1");
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 2)]);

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
  const plans = await SubscriptionPlan.create([
    { name: "Basic", monthlyPrice: 50000, currency: "RWF", maxVacancies: 3, durationDays: 30, description: "3 vacancies", active: true },
    { name: "Standard", monthlyPrice: 100000, currency: "RWF", maxVacancies: 10, durationDays: 30, description: "10 vacancies", active: true },
  ]);
  const plan = plans[0];

  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const school = await School.create({ name: `${RUN} TVET School`, code: RUN.slice(-6).toUpperCase(), district: "Gasabo", active: true });

  console.log("\nA. Public config + school codes");
  const cfg = await req("GET", "/api/config/payment");
  check("payment config exposes USSD", cfg.status === 200 && cfg.body.ussd === "*182*1*1#", cfg.body);
  check("payment config exposes payee number", cfg.status === 200 && cfg.body.payeeNumber === "0792227073", cfg.body);

  const schools = await req("GET", "/api/schools");
  check("school list is public", schools.status === 200 && schools.body.some((s) => s.code === school.code));

  const badValidate = await req("POST", "/api/schools/validate", { body: { code: "NOPE1234" } });
  check("invalid school code rejected", badValidate.status === 200 && badValidate.body.valid === false);
  const goodValidate = await req("POST", "/api/schools/validate", { body: { code: school.code } });
  check("valid school code accepted", goodValidate.body.valid === true);

  console.log("\nB. Admin bootstrap");
  const adminEmail = `admin-${RUN}@example.com`;
  const bootstrap = await req("POST", "/api/admin/bootstrap", {
    body: { fullName: "Flow Admin", email: adminEmail, phone: `0700${RUN.slice(-6)}`, password: "password123" },
  });
  check("admin bootstrap succeeds on empty DB", bootstrap.status === 201, bootstrap.body);
  const adminToken = await login(adminEmail, "password123");
  check("admin can log in", !!adminToken);

  console.log("\nC. Student registration");
  const idUpload = await upload("/api/register-uploads/student_id", PDF, "student-id.pdf", "application/pdf");
  check("student ID upload succeeds", idUpload.status === 201 && !!idUpload.body.fileId, idUpload.body);

  const studentEmail = `student-${RUN}@example.com`;
  const studentPhone = `0788${RUN.slice(-6)}`;
  const studentBody = {
    fullName: "Flow Student",
    email: studentEmail,
    phone: studentPhone,
    password: "password123",
    schoolCode: "WRONGCODE",
    admissionNumber: `${RUN}-ADM`,
    educationLevel: "Diploma",
    trade: "Software Development",
    academicYear: "2025/2026",
    studentIdDocumentFileId: idUpload.body.fileId,
  };

  const badStudent = await req("POST", "/api/auth/register/student", { body: studentBody });
  check("registration blocked by wrong school code", badStudent.status === 400, badStudent.body);
  check("no user persisted after wrong code", (await User.countDocuments({ email: studentEmail })) === 0);

  const studentReg = await req("POST", "/api/auth/register/student", { body: { ...studentBody, schoolCode: school.code } });
  check("student registration succeeds with valid code", studentReg.status === 201 && !!studentReg.body.token, studentReg.body);
  const studentToken = studentReg.body.token;
  const studentUserId = studentReg.body.user.id;

  const studentVer = await StudentVerification.findOne({ userId: studentUserId });
  check("student verification row created as PENDING", !!studentVer && studentVer.status === "PENDING");
  check("student profile starts unverified", (await StudentProfile.findOne({ userId: studentUserId })).verificationStatus === "PENDING");

  const duplicateAdmission = await req("POST", "/api/auth/register/student", {
    body: { ...studentBody, email: `student2-${RUN}@example.com`, phone: `0789${RUN.slice(-6)}`, schoolCode: school.code },
  });
  check("duplicate admission number rejected", duplicateAdmission.status === 409, duplicateAdmission.body);

  console.log("\nD. Company registration + verification");
  const logo = await upload("/api/register-uploads/logo", PNG, "logo.png", "image/png");
  const certificate = await upload("/api/register-uploads/company_registration", PDF, "certificate.pdf", "application/pdf");
  const companyEmail = `company-${RUN}@example.com`;
  const companyPhone = `0722${RUN.slice(-6)}`;
  const companyBody = {
    companyName: `${RUN} Ltd`,
    email: companyEmail,
    phone: companyPhone,
    password: "password123",
    address: "KG 11 Ave",
    district: "Gasabo",
    sector: "Information Technology",
    description: "Software company",
    businessRegistrationNumber: `${RUN}-CPR`,
    supportedTrades: ["Software Development"],
    logoFileId: logo.body.fileId,
    registrationDocumentFileId: certificate.body.fileId,
  };

  const noLogo = await req("POST", "/api/auth/register/company", { body: { ...companyBody, logoFileId: undefined } });
  check("company registration without logo blocked", noLogo.status === 400, noLogo.body);

  const companyReg = await req("POST", "/api/auth/register/company", { body: companyBody });
  check("company registration succeeds", companyReg.status === 201 && !!companyReg.body.token, companyReg.body);
  const companyToken = companyReg.body.token;
  const companyUserId = companyReg.body.user.id;
  const companyProfile = await CompanyProfile.findOne({ userId: companyUserId });

  const pendingCompanies = await req("GET", "/api/admin/company-verifications?status=PENDING", { token: adminToken });
  const companyVerification = pendingCompanies.body.find(
    (v) => v.company && v.company.id === companyProfile._id.toString()
  );
  check("admin lists company verification", !!companyVerification, pendingCompanies.body && pendingCompanies.body.length);

  const approveCompany = await req("PATCH", `/api/admin/company-verifications/${companyVerification.id}`, {
    token: adminToken,
    body: { decision: "APPROVED", notes: "Verified" },
  });
  check("company verification approved", approveCompany.status === 200, approveCompany.body);
  check("company profile APPROVED", (await CompanyProfile.findById(companyProfile._id)).verificationStatus === "APPROVED");

  const rejectMissingReason = await req("PATCH", `/api/admin/company-verifications/${companyVerification.id}`, {
    token: adminToken,
    body: { decision: "REJECTED" },
  });
  check("rejection without reason rejected", rejectMissingReason.status === 400, rejectMissingReason.body);

  const nonAdminList = await req("GET", "/api/admin/company-verifications", { token: companyToken });
  check("company cannot access admin routes", nonAdminList.status === 403);

  console.log("\nE. Publish gated by subscription");
  const publishBody = {
    title: "Flow Intern",
    description: "Software internship",
    programme: "Software Development",
    location: "Kigali",
    trade: "Software Development",
    vacancies: 1,
    deadline: new Date(Date.now() + 86400000 * 10).toISOString(),
    targetTrades: ["Software Development"],
    targetEducationLevels: ["Diploma"],
  };

  const noSub = await req("POST", "/api/internships", { token: companyToken, body: publishBody });
  check("publish blocked without subscription", noSub.status === 403, noSub.body);

  const sub = await req("POST", "/api/companies/subscribe", { token: companyToken, body: { planId: plan._id.toString() } });
  check("subscription request created as PENDING", sub.status === 201 && sub.body.status === "PENDING", sub.body);
  const subscriptionId = sub.body._id;

  const stillBlocked = await req("POST", "/api/internships", { token: companyToken, body: publishBody });
  check("publish blocked while subscription PENDING", stillBlocked.status === 403, stillBlocked.body);

  console.log("\nF. Vacancy payment with MoMo evidence");
  const vacancy = await Internship.create({
    companySupervisorEmail: companyEmail,
    companyId: companyProfile._id,
    logoFileId: companyProfile.logoFileId,
    title: "Flow Intern",
    companyName: `${RUN} Ltd`,
    description: "Software internship",
    programme: "Software Development",
    location: "Kigali",
    trade: "Software Development",
    vacancies: 1,
    deadline: new Date(Date.now() + 86400000 * 10),
    status: "PENDING_PAYMENT",
    targetTrades: ["Software Development"],
    targetEducationLevels: ["Diploma"],
  });

  const screenshot = await upload("/api/uploads/document", PNG, "momo.png", "image/png", companyToken);
  check("MoMo screenshot upload succeeds", screenshot.status === 201, screenshot.body);

  const noSms = await req("POST", `/api/internships/${vacancy._id}/payment`, {
    token: companyToken,
    body: { screenshotFileId: screenshot.body.fileId, reference: `${RUN}-REF-1`, amount: 10000 },
  });
  check("payment without SMS rejected", noSms.status === 400, noSms.body);

  const reference = `${RUN}-REF`;
  const payment = await req("POST", `/api/internships/${vacancy._id}/payment`, {
    token: companyToken,
    body: {
      screenshotFileId: screenshot.body.fileId,
      smsText: "You have received 10,000 RWF from 0788000000. New balance 25,000 RWF. Ref MP240101.1234.A1",
      reference,
      amount: 10000,
    },
  });
  check("payment submitted as PENDING", payment.status === 201 && payment.body.payment.status === "PENDING", payment.body);
  const paymentId = payment.body.payment.id;

  const secondVacancy = await Internship.create({
    companySupervisorEmail: companyEmail,
    companyId: companyProfile._id,
    title: "Flow Intern 2",
    companyName: `${RUN} Ltd`,
    description: "Second role",
    programme: "Software Development",
    location: "Kigali",
    trade: "Software Development",
    vacancies: 1,
    status: "PENDING_PAYMENT",
  });
  const duplicate = await req("POST", `/api/internships/${secondVacancy._id}/payment`, {
    token: companyToken,
    body: {
      screenshotFileId: screenshot.body.fileId,
      smsText: "You have received 10,000 RWF. Ref MP240101.1234.A1",
      reference,
      amount: 10000,
    },
  });
  check("duplicate MTN reference rejected", duplicate.status === 409, duplicate.body);

  console.log("\nG. Admin payment decision activates subscription");
  const pendingPayments = await req("GET", "/api/admin/payments?status=PENDING", { token: adminToken });
  check("admin lists pending payments", pendingPayments.status === 200 && pendingPayments.body.some((p) => p.reference === reference));

  const detail = await req("GET", `/api/admin/payments/${paymentId}`, { token: adminToken });
  check("payment detail includes screenshot", !!detail.body.evidence && !!detail.body.evidence.screenshot, detail.body && detail.body.evidence);
  check("payment detail includes SMS text", !!detail.body.evidence.smsText);

  const approve = await req("PATCH", `/api/admin/payments/${paymentId}`, { token: adminToken, body: { decision: "APPROVED" } });
  check("payment approved", approve.status === 200 && approve.body.status === "APPROVED", approve.body);

  const subDoc = await CompanySubscription.findById(subscriptionId).lean();
  check("subscription now ACTIVE", subDoc.status === "ACTIVE", subDoc.status);
  check("expiry is 30 days out", !!subDoc.expiryDate && Math.abs(new Date(subDoc.expiryDate).getTime() - (Date.now() + 30 * 86400000)) < 60000);

  const vacancyDoc = await Internship.findById(vacancy._id);
  check("vacancy APPROVED and published", vacancyDoc.status === "APPROVED" && !!vacancyDoc.publishedAt, vacancyDoc.status);
  check("vacanciesUsed incremented", subDoc.vacanciesUsed === 1, subDoc.vacanciesUsed);

  const companyPayments = await req("GET", "/api/companies/payments", { token: companyToken });
  check("company sees own payment history", companyPayments.status === 200 && companyPayments.body.some((p) => p.reference === reference));

  console.log("\nH. Student verification then application");
  const unverified = await req("POST", `/api/applications/internships/${vacancy._id}`, {
    token: studentToken,
    body: { introLetterFileId: screenshot.body.fileId },
  });
  check("unverified student blocked", unverified.status === 403, unverified.body);

  const pendingStudents = await req("GET", "/api/admin/student-verifications?status=PENDING", { token: adminToken });
  const studentVerification = pendingStudents.body.find(
    (v) => v.student && v.student.admissionNumber === `${RUN}-ADM`
  );
  check("admin lists student verification", !!studentVerification, pendingStudents.body && pendingStudents.body.length);

  const approveStudent = await req("PATCH", `/api/admin/student-verifications/${studentVerification.id}`, {
    token: adminToken,
    body: { decision: "APPROVED", notes: "Genuine" },
  });
  check("student approved", approveStudent.status === 200 && approveStudent.body.status === "APPROVED", approveStudent.body);
  check("student profile APPROVED", (await StudentProfile.findOne({ userId: studentUserId })).verificationStatus === "APPROVED");

  const intro = await upload("/api/uploads/document", PDF, "introduction-letter.pdf", "application/pdf", studentToken);
  check("introduction letter upload", intro.status === 201, intro.body);

  const missingLetter = await req("POST", `/api/applications/internships/${vacancy._id}`, { token: studentToken, body: {} });
  check("application without letter rejected", missingLetter.status === 400, missingLetter.body);

  const applied = await req("POST", `/api/applications/internships/${vacancy._id}`, {
    token: studentToken,
    body: { introLetterFileId: intro.body.fileId, coverLetter: "Good fit", skills: "React" },
  });
  check("application with letter accepted", applied.status === 201 && !!applied.body.introLetter, applied.body);
  const applicationId = applied.body.id;

  const duplicateApply = await req("POST", `/api/applications/internships/${vacancy._id}`, {
    token: studentToken,
    body: { introLetterFileId: intro.body.fileId },
  });
  check("duplicate application rejected", duplicateApply.status === 409, duplicateApply.body);

  const companyApps = await req("GET", `/api/applications/internship/${vacancy._id}`, { token: companyToken });
  const appRow = companyApps.body.find((a) => a.id === applicationId);
  check("company sees application + letter metadata", !!appRow && !!appRow.introLetter);
  const letterFileId = appRow.introLetter.fileId;

  const ownStream = await req("GET", `/api/files/${letterFileId}?download=1`, { token: companyToken });
  check("company streams introduction letter", ownStream.status === 200);

  const studentStream = await req("GET", `/api/files/${letterFileId}`, { token: studentToken });
  check("owning student streams own letter", studentStream.status === 200);

  const outsider = await req("POST", "/api/auth/register/student", {
    body: {
      fullName: "Outsider",
      email: `outsider-${RUN}@example.com`,
      phone: `0790${RUN.slice(-6)}`,
      password: "password123",
      schoolCode: school.code,
      admissionNumber: `${RUN}-OUT`,
      educationLevel: "Diploma",
      trade: "Software Development",
      academicYear: "2025/2026",
      studentIdDocumentFileId: idUpload.body.fileId,
    },
  });
  const outsiderToken = outsider.body.token;
  const stolen = await req("GET", `/api/files/${letterFileId}`, { token: outsiderToken });
  check("outsider cannot read introduction letter", stolen.status === 403, stolen.status);

  console.log("\nI. Messaging attachments");
  const conv = await req("POST", "/api/conversations", { token: companyToken, body: { participantId: studentUserId } });
  check("conversation created", conv.status === 200 && !!conv.body._id, conv.body);

  const chatFile = await upload("/api/uploads/chat", PDF, "notes.pdf", "application/pdf", studentToken);
  const sent = await req("POST", `/api/conversations/${conv.body._id}/messages`, {
    token: studentToken,
    body: { content: "Notes attached", attachments: [chatFile.body.fileId] },
  });
  check("message with attachment sent", sent.status === 201 && sent.body.attachments.length === 1, sent.body);

  const inbox = await req("GET", `/api/conversations/${conv.body._id}/messages`, { token: companyToken });
  check("recipient receives attachment", inbox.status === 200 && inbox.body[0].attachments.length === 1);

  const spy = await req("GET", `/api/conversations/${conv.body._id}/messages`, { token: outsiderToken });
  check("non-participant blocked from conversation", spy.status === 403, spy.status);

  const foreignFile = await upload("/api/uploads/chat", PDF, "foreign.pdf", "application/pdf", outsiderToken);
  const foreignSend = await req("POST", `/api/conversations/${conv.body._id}/messages`, {
    token: outsiderToken,
    body: { content: "intruder", attachments: [foreignFile.body.fileId] },
  });
  check("non-participant cannot post message", foreignSend.status === 403, foreignSend.status);

  const shared = await req("GET", `/api/conversations/${conv.body._id}/attachments`, { token: companyToken });
  check("shared attachment list works", shared.status === 200 && shared.body.length === 1, shared.body);

  console.log("\nJ. Expiry blocks publishing again");
  await CompanySubscription.updateOne({ _id: subscriptionId }, { status: "EXPIRED", expiryDate: new Date(Date.now() - 1000) });
  const blocked = await req("POST", "/api/internships", { token: companyToken, body: publishBody });
  check("publish blocked when subscription expired", blocked.status === 403, blocked.body);

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
}

run().catch(async (err) => {
  console.error("Flow verification crashed:", err);
  if (server) await new Promise((r) => server.close(r));
  try {
    await mongoose.connection.dropDatabase();
  } catch {
    /* ignore */
  }
  await mongoose.disconnect();
  process.exit(1);
});