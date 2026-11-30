require("dotenv").config();
const bcrypt = require("bcryptjs");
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
const { SubscriptionPlan, CompanySubscription, Payment, Notification, Conversation, Message, SavedInternship } = require("../models/AllModels");

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "Password123!";
const DAY = 24 * 60 * 60 * 1000;

const ADMINS = [
  { fullName: "Platform Admin", email: "admin@rwanda.connect", phone: "+250780000001", role: "PLATFORM_ADMIN" },
  { fullName: "Rwanda Connect Support", email: "support@rwanda.connect", phone: "+250780000002", role: "ADMIN" },
];

const STUDENTS = [
  { fullName: "Alice Uwase", email: "alice.uwase@student.rwanda.connect", phone: "+250781000001", schoolCode: "TVET-KIG-0001", trade: "Software Development", educationLevel: "Advanced Diploma", admissionNumber: "AD/2023/0001", academicYear: "2025-2026", gender: "Female", district: "Gasabo" },
  { fullName: "Eric Mugisha", email: "eric.mugisha@student.rwanda.connect", phone: "+250781000002", schoolCode: "TVET-SOU-0001", trade: "Electrical Technology", educationLevel: "Diploma", admissionNumber: "AD/2023/0002", academicYear: "2025-2026", gender: "Male", district: "Huye" },
  { fullName: "Claudine Mukamana", email: "claudine.mukamana@student.rwanda.connect", phone: "+250781000003", schoolCode: "TVET-NOR-0001", trade: "Culinary Arts", educationLevel: "Diploma", admissionNumber: "AD/2024/0003", academicYear: "2025-2026", gender: "Female", district: "Musanze" },
  { fullName: "Jean Bosco Niyonzima", email: "jb.niyonzima@student.rwanda.connect", phone: "+250781000004", schoolCode: "TVET-NOR-0002", trade: "Automotive Technology", educationLevel: "Advanced Diploma", admissionNumber: "AD/2022/0004", academicYear: "2025-2026", gender: "Male", district: "Musanze" },
  { fullName: "Diane Ingabire", email: "diane.ingabire@student.rwanda.connect", phone: "+250781000005", schoolCode: "TVET-EAS-0001", trade: "Accounting", educationLevel: "Diploma", admissionNumber: "AD/2024/0005", academicYear: "2025-2026", gender: "Female", district: "Rwamagana" },
  { fullName: "Patrick Habimana", email: "patrick.habimana@student.rwanda.connect", phone: "+250781000006", schoolCode: "TVET-WES-0001", trade: "Building Technology", educationLevel: "Advanced Diploma", admissionNumber: "AD/2023/0006", academicYear: "2025-2026", gender: "Male", district: "Karongi" },
  { fullName: "Sandrine Uwintwali", email: "sandrine.uwintwali@student.rwanda.connect", phone: "+250781000007", schoolCode: "TVET-KIG-0003", trade: "Tailoring and Fashion Design", educationLevel: "Certificate", admissionNumber: "AD/2025/0007", academicYear: "2025-2026", gender: "Female", district: "Kicukiro" },
  { fullName: "Emmanuel Bizimana", email: "emmanuel.bizimana@student.rwanda.connect", phone: "+250781000008", schoolCode: "TVET-EAS-0002", trade: "Welding and Metal Fabrication", educationLevel: "Diploma", admissionNumber: "AD/2023/0008", academicYear: "2025-2026", gender: "Male", district: "Ngoma" },
];

const COMPANIES = [
  { companyName: "Kigali Innovation Hub Ltd", email: "grace.nyiransabimana@kigalihub.rw", phone: "+250782000001", contactPerson: "Grace Nyiransabimana", contactPosition: "HR Manager", district: "Gasabo", sector: "Information Technology", sectorCode: "ICT", address: "KG 11 Ave, Kigali", website: "https://kigalihub.rw", registrationNumber: "REG/2019/1001", description: "Software development and digital transformation company serving banks and public institutions.", supportedTrades: ["Software Development", "Computer Systems and Networks", "Graphic Design"] },
  { companyName: "Rwanda Energy Group", email: "michel.habarurema@reg.rw", phone: "+250782000002", contactPerson: "Michel Habarurema", contactPosition: "Regional Supervisor", district: "Kicukiro", sector: "Energy and Utilities", sectorCode: "ENERGY", address: "Niboye, Kigali", website: "https://reg.rw", registrationNumber: "REG/2014/2002", description: "National utility responsible for electricity access, transmission and distribution.", supportedTrades: ["Electrical Technology", "Industrial Electricity", "Electronics"] },
  { companyName: "Bank of Kigali", email: "diane.u@bk.rw", phone: "+250782000003", contactPerson: "Diane Uwamahoro", contactPosition: "Talent Acquisition Lead", district: "Nyarugenge", sector: "Banking and Finance", sectorCode: "FINANCE", address: "KN 72 St, Kigali", website: "https://bk.rw", registrationNumber: "REG/1966/3003", description: "Leading commercial bank in Rwanda with a wide branch and agency network.", supportedTrades: ["Accounting", "Business Services", "Secretarial and Office Management"] },
  { companyName: "Serena Hotels Rwanda", email: "jc.iradukunda@serena.rw", phone: "+250782000004", contactPerson: "Jean Claude Iradukunda", contactPosition: "Training Coordinator", district: "Nyarugenge", sector: "Hospitality and Tourism", sectorCode: "TOURISM", address: "Kigali Serena Hotel, Kigali", website: "https://serena.rw", registrationNumber: "REG/1995/4004", description: "Hospitality group operating hotels and conference facilities across Rwanda.", supportedTrades: ["Hospitality", "Culinary Arts", "Food and Beverage Services", "Room Division Management"] },
];

const INTERNSHIPS = [
  { company: "Kigali Innovation Hub Ltd", title: "Junior Software Developer Intern", trade: "Software Development", location: "Kigali, Gasabo", district: "Gasabo", sector: "Information Technology", vacancies: 3, duration: "3 months", requirements: "Comfortable with JavaScript and Node.js basics; Git workflow; strong problem solving.", skills: ["JavaScript", "Node.js", "React", "MongoDB"], targetTrades: ["Software Development", "Computer Systems and Architecture"] },
  { company: "Kigali Innovation Hub Ltd", title: "Network Support Intern", trade: "Computer Systems and Networks", location: "Kigali, Gasabo", district: "Gasabo", sector: "Information Technology", vacancies: 2, duration: "3 months", requirements: "CCNA level networking knowledge; able to configure routers and switches.", skills: ["CCNA", "TCP/IP", "Windows Server"], targetTrades: ["Computer Systems and Networks", "Networking"] },
  { company: "Rwanda Energy Group", title: "Electrical Maintenance Intern", trade: "Electrical Technology", location: "Kigali, Kicukiro", district: "Kicukiro", sector: "Energy and Utilities", vacancies: 4, duration: "6 months", requirements: "Diploma in Electrical Technology; safety training provided; field work across Kigali.", skills: ["Electrical installation", "Safety", "Maintenance"], targetTrades: ["Electrical Technology", "Industrial Electricity"] },
  { company: "Bank of Kigali", title: "Accounting Intern", trade: "Accounting", location: "Kigali, Nyarugenge", district: "Nyarugenge", sector: "Banking and Finance", vacancies: 2, duration: "3 months", requirements: "Good command of bookkeeping; Excel skills; confidentiality.", skills: ["Accounting", "Excel", "Reconciliation"], targetTrades: ["Accounting", "Business Services"] },
  { company: "Serena Hotels Rwanda", title: "Kitchen Operations Intern", trade: "Culinary Arts", location: "Kigali, Nyarugenge", district: "Nyarugenge", sector: "Hospitality and Tourism", vacancies: 3, duration: "3 months", requirements: "Food handling certificate or willingness to obtain one; weekend availability.", skills: ["Food preparation", "Hygiene", "Teamwork"], targetTrades: ["Culinary Arts", "Food and Beverage Services"] },
  { company: "Serena Hotels Rwanda", title: "Housekeeping Intern", trade: "Room Division Management", location: "Kigali, Nyarugenge", district: "Nyarugenge", sector: "Hospitality and Tourism", vacancies: 2, duration: "3 months", requirements: "Attention to detail; guest service orientation.", skills: ["Housekeeping", "Guest service"], targetTrades: ["Room Division Management", "Hospitality"] },
];

const APPLICATIONS = [
  { student: "alice.uwase@student.rwanda.connect", company: "Kigali Innovation Hub Ltd", internshipTitle: "Junior Software Developer Intern", status: "SHORTLISTED", skills: "JavaScript, Node.js, React", coverLetter: "I am in my final year of Software Development at IPRC Kigali and I have built two web applications using Node.js and MongoDB." },
  { student: "eric.mugisha@student.rwanda.connect", company: "Rwanda Energy Group", internshipTitle: "Electrical Maintenance Intern", status: "UNDER_REVIEW", skills: "Electrical installation, Wiring", coverLetter: "I completed my industrial attachment at a substation in Huye and I am eager to continue with REG." },
  { student: "diane.ingabire@student.rwanda.connect", company: "Bank of Kigali", internshipTitle: "Accounting Intern", status: "ACCEPTED", skills: "Accounting, Excel", coverLetter: "I have strong bookkeeping skills and I am available for the full three months." },
  { student: "claudine.mukamana@student.rwanda.connect", company: "Serena Hotels Rwanda", internshipTitle: "Kitchen Operations Intern", status: "INTERVIEW", skills: "Food preparation, Hygiene", coverLetter: "I trained at IPRC Musanze culinary arts department and I would like to join your kitchen brigade." },
  { student: "patrick.habimana@student.rwanda.connect", company: "Kigali Innovation Hub Ltd", internshipTitle: "Network Support Intern", status: "SUBMITTED", skills: "CCNA, TCP/IP", coverLetter: "I have configured small office networks during my school labs." },
  { student: "sandrine.uwintwali@student.rwanda.connect", company: "Serena Hotels Rwanda", internshipTitle: "Housekeeping Intern", status: "SUBMITTED", skills: "Housekeeping, Guest service", coverLetter: "I am a tailoring student looking for hospitality exposure." },
];

async function upsertUser({ fullName, email, phone, password, role, enabled = true }) {
  const passwordHash = await bcrypt.hash(password || DEMO_PASSWORD, 10);
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    await User.updateOne({ _id: existing._id }, { $set: { fullName, phone, role, enabled } });
    return existing._id;
  }
  const doc = await User.create({ fullName, email: email.toLowerCase(), phone, passwordHash, role, enabled });
  return doc._id;
}

async function main() {
  await connectDB();
  const summary = {};

  summary.admins = 0;
  const adminIds = {};
  for (const a of ADMINS) {
    adminIds[a.email] = await upsertUser({ ...a, password: DEMO_PASSWORD });
    summary.admins += 1;
  }
  const platformAdminId = adminIds["admin@rwanda.connect"];

  const schools = await School.find({}, { _id: 1, name: 1, code: 1, district: 1, provinceId: 1, provinceName: 1 }).lean();
  const schoolByCode = new Map(schools.map((s) => [s.code, s]));

  summary.students = 0;
  const studentIds = {};
  const studentProfiles = new Map();
  for (const s of STUDENTS) {
    const userId = await upsertUser({ fullName: s.fullName, email: s.email, phone: s.phone, role: "STUDENT", enabled: true });
    studentIds[s.email] = userId;
    summary.students += 1;

    const school = schoolByCode.get(s.schoolCode);
    if (!school) throw new Error(`Unknown school code ${s.schoolCode}`);
    const profile = await StudentProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          institution: school.name,
          schoolId: school._id,
          schoolName: school.name,
          schoolCode: school.code,
          provinceId: school.provinceId,
          province: school.provinceName,
          districtId: undefined,
          district: s.district || school.district,
          admissionNumber: s.admissionNumber,
          educationLevel: s.educationLevel,
          trade: s.trade,
          department: "Main Campus",
          section: s.educationLevel,
          specialization: s.trade,
          academicYear: s.academicYear,
          verificationStatus: "APPROVED",
          verifiedAt: new Date(),
          verifiedBy: platformAdminId,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    studentProfiles.set(s.email, profile);

    await StudentVerification.updateOne(
      { studentId: profile._id, userId },
      {
        $set: {
          studentId: profile._id,
          userId,
          status: "APPROVED",
          submittedAt: new Date(Date.now() - 20 * DAY),
          reviewedAt: new Date(Date.now() - 18 * DAY),
          reviewedBy: platformAdminId,
          decisionNotes: "Documents verified against school records.",
          snapshot: {
            institution: profile.institution,
            schoolId: profile.schoolId,
            schoolName: profile.schoolName,
            schoolCode: profile.schoolCode,
            province: profile.province,
            district: profile.district,
            admissionNumber: profile.admissionNumber,
            educationLevel: profile.educationLevel,
            trade: profile.trade,
            department: profile.department,
            section: profile.section,
            specialization: profile.specialization,
            academicYear: profile.academicYear,
          },
          history: [
            { status: "PENDING", notes: "Submitted by student", at: new Date(Date.now() - 20 * DAY) },
            { status: "APPROVED", notes: "Documents verified", reviewedBy: platformAdminId, at: new Date(Date.now() - 18 * DAY) },
          ],
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }

  summary.companies = 0;
  const companyIds = {};
  const companyDocs = new Map();
  for (const c of COMPANIES) {
    const userId = await upsertUser({ fullName: c.contactPerson, email: c.email, phone: c.phone, role: "COMPANY_SUPERVISOR", enabled: true });
    summary.companies += 1;

    const profile = await CompanyProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          companyName: c.companyName,
          officialEmail: c.email,
          phone: c.phone,
          address: c.address,
          district: c.district,
          sector: c.sector,
          description: c.description,
          website: c.website,
          contactPerson: c.contactPerson,
          contactPosition: c.contactPosition,
          businessRegistrationNumber: c.registrationNumber,
          supportedTrades: c.supportedTrades,
          verificationStatus: "APPROVED",
          verifiedAt: new Date(),
          verifiedBy: platformAdminId,
          verificationNotes: "Company registration certificate checked.",
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    companyIds[c.companyName] = userId;
    companyDocs.set(c.companyName, profile);

    await CompanyVerification.updateOne(
      { companyId: profile._id, userId },
      {
        $set: {
          companyId: profile._id,
          userId,
          status: "APPROVED",
          submittedAt: new Date(Date.now() - 30 * DAY),
          reviewedAt: new Date(Date.now() - 27 * DAY),
          reviewedBy: platformAdminId,
          decisionNotes: "RDB registration certificate verified.",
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
          history: [
            { status: "PENDING", notes: "Submitted by company", at: new Date(Date.now() - 30 * DAY) },
            { status: "APPROVED", notes: "Registration verified", reviewedBy: platformAdminId, at: new Date(Date.now() - 27 * DAY) },
          ],
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }

  summary.internships = 0;
  const internshipDocs = new Map();
  const companyEmails = new Map();
  for (const c of COMPANIES) {
    const doc = await CompanyProfile.findById(companyDocs.get(c.companyName)._id).select("officialEmail").lean();
    companyEmails.set(c.companyName, doc.officialEmail);
  }
  for (const i of INTERNSHIPS) {
    const company = companyDocs.get(i.company);
    if (!company) throw new Error(`Unknown company ${i.company}`);
    const doc = await Internship.findOneAndUpdate(
      { companySupervisorEmail: companyEmails.get(i.company), title: i.title },
      {
        $set: {
          companySupervisorEmail: companyEmails.get(i.company),
          companyId: company._id,
          title: i.title,
          companyName: i.company,
          description: `Internship opportunity for ${i.trade} students at ${i.company}. ${i.requirements}`,
          programme: i.trade,
          location: i.location,
          sector: i.sector,
          district: i.district,
          requirements: i.requirements,
          requiredQualifications: i.educationLevel || "Diploma",
          skills: i.skills,
          duration: i.duration,
          trade: i.trade,
          targetTrades: i.targetTrades || [i.trade],
          targetEducationLevels: ["Certificate", "Diploma", "Advanced Diploma"],
          minEducationLevel: "Certificate",
          vacancies: i.vacancies,
          filledVacancies: 0,
          deadline: new Date(Date.now() + 30 * DAY),
          status: "APPROVED",
          approvedBy: platformAdminId,
          approvedAt: new Date(Date.now() - 10 * DAY),
          publishedAt: new Date(Date.now() - 9 * DAY),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    internshipDocs.set(i.internshipTitle || i.title, doc);
    summary.internships += 1;
  }

  summary.applications = 0;
  for (const a of APPLICATIONS) {
    const studentId = studentIds[a.student];
    const profile = studentProfiles.get(a.student);
    const internship = internshipDocs.get(a.internshipTitle);
    if (!studentId || !internship) throw new Error(`Missing reference for application ${a.student} -> ${a.internshipTitle}`);
    const companyUserId = companyIds[a.company];

    await Application.updateOne(
      { studentEmail: a.student.toLowerCase(), internshipId: String(internship._id) },
      {
        $set: {
          studentEmail: a.student.toLowerCase(),
          studentId,
          companyUserId,
          internshipId: String(internship._id),
          status: a.status,
          coverLetter: a.coverLetter,
          skills: a.skills,
          phone: (await User.findById(studentId).select("phone").lean()).phone,
          message: a.coverLetter,
          verifiedSnapshot: {
            trade: profile?.trade,
            institution: profile?.institution,
            educationLevel: profile?.educationLevel,
            admissionNumber: profile?.admissionNumber,
          },
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
    summary.applications += 1;
  }

  summary.subscriptions = 0;
  summary.payments = 0;
  for (const c of COMPANIES) {
    const company = companyDocs.get(c.companyName);
    const plan = await SubscriptionPlan.findOne({ name: "Standard" });
    const subscription = await CompanySubscription.findOneAndUpdate(
      { companyId: company._id, planId: plan._id },
      {
        $set: {
          companyId: company._id,
          planId: plan._id,
          status: "ACTIVE",
          startDate: new Date(Date.now() - 10 * DAY),
          expiryDate: new Date(Date.now() + 20 * DAY),
          activatedAt: new Date(Date.now() - 10 * DAY),
          activatedBy: platformAdminId,
          planSnapshot: { name: plan.name, monthlyPrice: plan.monthlyPrice, currency: plan.currency, maxVacancies: plan.maxVacancies, durationDays: plan.durationDays },
          vacanciesUsed: 1,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    summary.subscriptions += 1;

    const payment = await Payment.findOneAndUpdate(
      { reference: `DEMO-${c.registrationNumber}` },
      {
        $set: {
          companyId: company._id,
          subscriptionId: subscription._id,
          planId: plan._id,
          purpose: "SUBSCRIPTION",
          amount: plan.monthlyPrice,
          currency: "RWF",
          paymentMethod: "MTN_MOMO",
          payerPhone: c.phone,
          reference: `DEMO-${c.registrationNumber}`,
          transactionId: `DEMO-TXN-${c.registrationNumber}`,
          providerStatus: "SUCCESSFUL",
          status: "APPROVED",
          reviewedBy: platformAdminId,
          reviewedAt: new Date(Date.now() - 10 * DAY),
          createdAt: new Date(Date.now() - 11 * DAY),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    summary.payments += 1;
  }

  summary.notifications = 0;
  for (const a of APPLICATIONS) {
    const studentId = studentIds[a.student];
    const companyUserId = companyIds[a.company];
    const internship = internshipDocs.get(a.internshipTitle);
    await Notification.updateOne(
      { userId: companyUserId, entityType: "Application", entityId: String(internship._id), type: "APPLICATION_" + a.status },
      {
        $set: {
          userId: companyUserId,
          title: `New application: ${a.internshipTitle}`,
          message: `${a.student} applied for ${a.internshipTitle}.`,
          type: "APPLICATION_" + a.status,
          category: "APPLICATION",
          entityType: "Application",
          entityId: String(internship._id),
          read: false,
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
    summary.notifications += 1;

    await Notification.updateOne(
      { userId: studentId, type: "APPLICATION_" + a.status, entityId: String(internship._id) },
      {
        $set: {
          userId: studentId,
          title: "Application update",
          message: `Your application for ${a.internshipTitle} is now ${a.status}.`,
          type: "APPLICATION_" + a.status,
          category: "APPLICATION",
          entityType: "Application",
          entityId: String(internship._id),
          read: a.status === "SUBMITTED",
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
    summary.notifications += 1;
  }

  summary.conversations = 0;
  summary.messages = 0;
  const conversationPairs = [
    ["alice.uwase@student.rwanda.connect", "grace.nyiransabimana@kigalihub.rw", "Hello, thank you for shortlisting me for the software developer internship."],
    ["diane.ingabire@student.rwanda.connect", "diane.u@bk.rw", "I have received my acceptance letter, thank you."],
  ];
  for (const [studentEmail, companyEmail, firstMessage] of conversationPairs) {
    const studentId = studentIds[studentEmail];
    const company = COMPANIES.find((c) => c.email === companyEmail);
    const companyUserId = companyIds[company.companyName];
    const participants = [studentId, companyUserId].sort((a, b) => String(a).localeCompare(String(b)));
    const conversation = await Conversation.findOneAndUpdate(
      { participants },
      { $set: { participants, lastMessage: firstMessage, lastMessageAt: new Date() } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    summary.conversations += 1;
    await Message.updateOne(
      { conversationId: conversation._id, senderId: studentId, content: firstMessage },
      { $set: { conversationId: conversation._id, senderId: studentId, content: firstMessage, readBy: [studentId] } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    summary.messages += 1;
  }

  summary.savedInternships = 0;
  const aliceId = studentIds["alice.uwase@student.rwanda.connect"];
  const saved = internshipDocs.get("Junior Software Developer Intern");
  if (aliceId && saved) {
    await SavedInternship.updateOne(
      { studentId: aliceId, internshipId: saved._id },
      { $set: { studentId: aliceId, internshipId: saved._id } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    summary.savedInternships += 1;
  }

  summary.paymentSetting = 0;
  await PaymentSetting.updateOne(
    { key: "default" },
    {
      $set: {
        key: "default",
        momoPayeeName: process.env.MOMO_PAYEE_NAME || "InternConnect Rwanda",
        momoPayeeNumber: process.env.MOMO_PAYEE_NUMBER || "0792227073",
        momoUssd: process.env.MOMO_USSD || "*182*1*1#",
        currency: "RWF",
        instructions: "Pay the displayed amount from your MTN Mobile Money wallet, then upload the payment confirmation screenshot and the MTN SMS you received.",
        updatedBy: platformAdminId,
      },
    },
    { upsert: true, setDefaultsOnInsert: true }
  );
  summary.paymentSetting = 1;

  console.log("Demo seed complete:", JSON.stringify(summary));
  console.log(`Demo login password for every seeded account: ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Demo seed failed:", err.message);
  process.exit(1);
});