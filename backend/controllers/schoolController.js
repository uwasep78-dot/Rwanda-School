const crypto = require("crypto");
const School = require("../models/School");
const StudentProfile = require("../models/StudentProfile");
const Province = require("../models/Province");
const District = require("../models/District");
const Trade = require("../models/Trade");
const { audit } = require("../services/audit");

const LEVELS = ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"];

function schoolDoc(s, extra = {}) {
  return {
    id: s._id.toString(),
    name: s.name,
    code: s.code,
    officialIdentifier: s.officialIdentifier || null,
    institutionType: s.institutionType || "TVET",
    directoryType: s.directoryType || null,
    directoryCategory: s.directoryCategory || null,
    directorySource: s.directorySource || null,
    directorySourceUrl: s.directorySourceUrl || null,
    directoryLastVerifiedAt: s.directoryLastVerifiedAt || null,
    provinceId: s.provinceId ? s.provinceId.toString() : null,
    provinceName: s.provinceName || null,
    districtId: s.districtId ? s.districtId.toString() : null,
    district: s.district || null,
    sector: s.sector || null,
    location: s.location || null,
    email: s.email || null,
    phone: s.phone || null,
    website: s.website || null,
    ownership: s.ownership || null,
    trades: (s.trades || []).map((t) => ({
      tradeId: t.tradeId ? t.tradeId.toString() : null,
      name: t.name,
      category: t.category || null,
      levels: t.levels || [],
    })),
    active: s.active,
    verificationStatus: s.verificationStatus,
    ...extra,
  };
}

// Public list (active schools only).
const list = async (req, res, next) => {
  try {
    const filter = { active: true };
    if (req.query.provinceId) filter.provinceId = req.query.provinceId;
    if (req.query.districtId) filter.districtId = req.query.districtId;
    const schools = await School.find(filter).sort({ provinceName: 1, name: 1 }).lean();
    res.json(schools.map((s) => schoolDoc(s)));
  } catch (err) {
    next(err);
  }
};

// Validate a school verification code (used during registration).
const validate = async (req, res, next) => {
  try {
    const code = String(req.body.code || "").trim().toUpperCase();
    if (code.length < 4) return res.json({ valid: false });
    const school = await School.findOne({ code, active: true }).lean();
    if (!school) return res.json({ valid: false });
    const trades = (school.trades || []).map((t) => ({ tradeId: t.tradeId ? t.tradeId.toString() : null, name: t.name, levels: t.levels || [] }));
    res.json({
      valid: true,
      schoolId: school._id.toString(),
      schoolName: school.name,
      code: school.code,
      province: school.provinceName || null,
      provinceId: school.provinceId ? school.provinceId.toString() : null,
      district: school.district || null,
      districtId: school.districtId ? school.districtId.toString() : null,
      trades,
    });
  } catch (err) {
    next(err);
  }
};

// ---- Admin: directory with student counts ----
const adminList = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.provinceId) filter.provinceId = req.query.provinceId;
    if (req.query.districtId) filter.districtId = req.query.districtId;
    if (req.query.status === "active") filter.active = true;
    if (req.query.status === "inactive") filter.active = false;
    if (req.query.q) filter.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const schools = await School.find(filter).sort({ provinceName: 1, name: 1 }).limit(1000).lean();
    const studentCounts = await StudentProfile.aggregate([
      { $match: { schoolId: { $in: schools.map((school) => school._id) } } },
      { $group: { _id: "$schoolId", count: { $sum: 1 } } },
    ]);
    const countsBySchool = new Map(studentCounts.map((entry) => [entry._id.toString(), entry.count]));
    const out = schools.map((school) => schoolDoc(school, {
      studentCount: countsBySchool.get(school._id.toString()) || 0,
    }));
    res.json(out);
  } catch (err) {
    next(err);
  }
};

// Generate the next unique TVET-<PROV>-NNNN code for a province.
async function nextTvetCode(provinceId, provinceName) {
  if (!provinceId) throw new Error("Province is required to generate a TVET code");
  const province = await Province.findById(provinceId).lean();
  if (!province) throw new Error("Province not found");
  const prefix = `TVET-${province.code}-`;
  const existing = await School.find({ code: new RegExp(`^${prefix}`) }).select("code").lean();
  let max = 0;
  for (const s of existing) {
    const seq = parseInt(s.code.slice(prefix.length), 10);
    if (!Number.isNaN(seq) && seq > max) max = seq;
  }
  const next = String(max + 1).padStart(4, "0");
  return prefix + next;
}

function generateRandomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

async function resolveTradeDocs(tradeNames) {
  const docs = [];
  for (const name of tradeNames || []) {
    const trade = await Trade.findOne({ name }).lean();
    if (!trade) continue;
    docs.push({ tradeId: trade._id, name: trade.name, category: trade.category || undefined });
  }
  return docs;
}

// ---- Admin: create ----
const adminCreate = async (req, res, next) => {
  try {
    const { name, provinceId, districtId, code } = req.body;
    if (!String(name || "").trim()) return res.status(400).json({ message: "School name is required" });

    let district = null;
    let province = null;
    if (provinceId) province = await Province.findById(provinceId).lean();
    if (districtId) district = await District.findById(districtId).lean();

    let finalCode = String(code || "").trim().toUpperCase();
    if (!finalCode) {
      if (provinceId) finalCode = await nextTvetCode(provinceId);
      else finalCode = generateRandomCode();
    }
    if (finalCode.length < 4) return res.status(400).json({ message: "Code must be at least 4 characters" });
    if (await School.findOne({ code: finalCode })) return res.status(409).json({ message: "Code already exists" });

    const school = await School.create({
      name: String(name).trim(),
      code: finalCode,
      provinceId: province ? province._id : undefined,
      provinceName: province ? province.name : district ? district.provinceName : undefined,
      districtId: district ? district._id : undefined,
      district: district ? district.name : req.body.district || undefined,
      sector: req.body.sector,
      location: req.body.location,
      email: req.body.email,
      phone: req.body.phone,
      website: req.body.website,
      ownership: req.body.ownership,
      trades: await resolveTradeDocs(req.body.tradeNames),
      active: req.body.active !== false,
      createdBy: req.user.id,
    });
    await audit(req, { action: "SCHOOL_CREATED", entityType: "School", entityId: school._id, after: { name: school.name, code: school.code } });
    res.status(201).json(schoolDoc(school));
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: "Code already exists" });
    next(err);
  }
};

// ---- Admin: update ----
const adminUpdate = async (req, res, next) => {
  try {
    const patch = {};
    const { name, provinceId, districtId, sector, location, email, phone, website, ownership, active, tradeNames, trades } = req.body;

    if (provinceId !== undefined) {
      const province = await Province.findById(provinceId).lean();
      if (provinceId && !province) return res.status(400).json({ message: "Invalid province" });
      patch.provinceId = province ? province._id : undefined;
      patch.provinceName = province ? province.name : undefined;
    }
    if (districtId !== undefined) {
      const district = await District.findById(districtId).lean();
      if (districtId && !district) return res.status(400).json({ message: "Invalid district" });
      patch.districtId = district ? district._id : undefined;
      patch.district = district ? district.name : undefined;
      if (!patch.provinceId && district) {
        patch.provinceId = district.provinceId;
        patch.provinceName = district.provinceName;
      }
    }

    if (name !== undefined) patch.name = String(name).trim();
    if (sector !== undefined) patch.sector = sector;
    if (location !== undefined) patch.location = location;
    if (email !== undefined) patch.email = email;
    if (phone !== undefined) patch.phone = phone;
    if (website !== undefined) patch.website = website;
    if (ownership !== undefined) patch.ownership = ownership;
    if (active !== undefined) patch.active = !!active;

    if (trades !== undefined) {
      if (!Array.isArray(trades)) return res.status(400).json({ message: "trades must be an array" });
      patch.trades = [];
      for (const t of trades) {
        const name = t.name || (t.tradeId ? (await Trade.findById(t.tradeId).lean())?.name : null);
        if (!name) continue;
        const trade = await Trade.findOne({ name }).lean();
        const levels = Array.isArray(t.levels) ? t.levels.filter((l) => LEVELS.includes(l)) : [];
        patch.trades.push({ tradeId: trade ? trade._id : undefined, name, category: trade ? trade.category : undefined, levels });
      }
    } else if (tradeNames !== undefined) {
      patch.trades = await resolveTradeDocs(tradeNames);
    }

    const school = await School.findByIdAndUpdate(req.params.id, patch, { new: true });
    if (!school) return res.status(404).json({ message: "School not found" });
    await audit(req, { action: "SCHOOL_UPDATED", entityType: "School", entityId: school._id, before: {}, after: patch });
    res.json(schoolDoc(school));
  } catch (err) {
    next(err);
  }
};

// ---- Admin: rotate code (auto TVET-<PROV>-NNNN) ----
const adminRotate = async (req, res, next) => {
  try {
    const school = await School.findById(req.params.id);
    if (!school) return res.status(404).json({ message: "School not found" });
    const oldCode = school.code;
    let newCode;
    if (school.provinceId) {
      newCode = await nextTvetCode(school.provinceId);
    } else {
      newCode = generateRandomCode();
    }
    school.code = newCode;
    await school.save();
    await audit(req, {
      action: "SCHOOL_CODE_ROTATED",
      entityType: "School",
      entityId: school._id,
      before: { code: oldCode },
      after: { code: school.code },
      reason: req.body.reason,
    });
    res.json({ id: school._id.toString(), code: school.code, previousCode: oldCode });
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: "Generated code collided, retry" });
    next(err);
  }
};

// ---- Admin: set active/inactive ----
const adminStatus = async (req, res, next) => {
  try {
    const active = req.body.active !== false;
    const school = await School.findByIdAndUpdate(req.params.id, { active }, { new: true });
    if (!school) return res.status(404).json({ message: "School not found" });
    await audit(req, {
      action: active ? "SCHOOL_ACTIVATED" : "SCHOOL_DEACTIVATED",
      entityType: "School",
      entityId: school._id,
      after: { active },
      reason: req.body.reason,
    });
    res.json(schoolDoc(school));
  } catch (err) {
    next(err);
  }
};

// ---- Admin: delete (soft) ----
const adminDelete = async (req, res, next) => {
  try {
    const school = await School.findById(req.params.id);
    if (!school) return res.status(404).json({ message: "School not found" });
    const students = await StudentProfile.countDocuments({ schoolId: school._id });
    if (students > 0) {
      return res.status(409).json({ message: `Cannot delete: ${students} student(s) are enrolled in this school. Deactivate instead.` });
    }
    await School.deleteOne({ _id: school._id });
    await audit(req, { action: "SCHOOL_DELETED", entityType: "School", entityId: school._id, after: { name: school.name, code: school.code } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

// ---- Admin: configure trades & levels for a school ----
const adminSetTrades = async (req, res, next) => {
  try {
    const { trades } = req.body;
    if (!Array.isArray(trades)) return res.status(400).json({ message: "trades array is required" });
    const school = await School.findById(req.params.id);
    if (!school) return res.status(404).json({ message: "School not found" });
    const docs = [];
    for (const t of trades) {
      const name = t.name || (t.tradeId ? (await Trade.findById(t.tradeId).lean())?.name : null);
      if (!name) continue;
      const trade = await Trade.findOne({ name }).lean();
      const levels = Array.isArray(t.levels) ? t.levels.filter((l) => LEVELS.includes(l)) : [];
      docs.push({ tradeId: trade ? trade._id : undefined, name, category: trade ? trade.category : undefined, levels });
    }
    school.trades = docs;
    await school.save();
    await audit(req, { action: "SCHOOL_TRADES_UPDATED", entityType: "School", entityId: school._id, after: { trades: docs.map((d) => ({ name: d.name, levels: d.levels })) } });
    res.json(schoolDoc(school));
  } catch (err) {
    next(err);
  }
};

// ---- Admin: list students of a school ----
const adminStudents = async (req, res, next) => {
  try {
    const filter = { schoolId: req.params.id };
    if (req.query.status) filter.verificationStatus = String(req.query.status).toUpperCase();
    if (req.query.trade) filter.trade = req.query.trade;
    const students = await StudentProfile.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    res.json(
      students.map((p) => ({
        id: p._id.toString(),
        admissionNumber: p.admissionNumber,
        trade: p.trade,
        educationLevel: p.educationLevel,
        province: p.province,
        district: p.district,
        verificationStatus: p.verificationStatus,
        createdAt: p.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
};

// ---- Admin: export students as CSV or JSON ----
const adminExport = async (req, res, next) => {
  try {
    const filter = {};
    if (req.params.id !== "all") filter.schoolId = req.params.id;
    if (req.query.provinceId) filter.provinceId = req.query.provinceId;
    if (req.query.districtId) filter.districtId = req.query.districtId;
    if (req.query.status) filter.verificationStatus = String(req.query.status).toUpperCase();
    const students = await StudentProfile.find(filter).sort({ createdAt: -1 }).limit(2000).lean();
    const format = String(req.query.format || "csv").toLowerCase();
    if (format === "json") return res.json(students.map(schoolStudentRow));
    const header = ["AdmissionNumber", "School", "Province", "District", "Trade", "EducationLevel", "VerificationStatus"];
    const rows = students.map((p) => [p.admissionNumber, p.schoolName, p.province, p.district, p.trade, p.educationLevel, p.verificationStatus]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell == null ? "" : cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="students-export.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

function schoolStudentRow(p) {
  return {
    admissionNumber: p.admissionNumber,
    school: p.schoolName,
    province: p.province,
    district: p.district,
    trade: p.trade,
    educationLevel: p.educationLevel,
    verificationStatus: p.verificationStatus,
  };
}

// ---- Admin: TVET platform stats ----
const adminStats = async (req, res, next) => {
  try {
    const [provinceCount, districtCount, schoolCount, tradeCount, studentCount] = await Promise.all([
      Province.countDocuments({ active: true }),
      District.countDocuments({ active: true }),
      School.countDocuments({ active: true }),
      Trade.countDocuments({ active: true }),
      StudentProfile.countDocuments(),
    ]);
    const [verified, pending, rejected] = await Promise.all([
      StudentProfile.countDocuments({ verificationStatus: "APPROVED" }),
      StudentProfile.countDocuments({ verificationStatus: "PENDING" }),
      StudentProfile.countDocuments({ verificationStatus: "REJECTED" }),
    ]);
    res.json({ provinces: provinceCount, districts: districtCount, schools: schoolCount, trades: tradeCount, students: studentCount, verified, pending, rejected });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  list,
  validate,
  adminList,
  adminCreate,
  adminUpdate,
  adminRotate,
  adminStatus,
  adminDelete,
  adminSetTrades,
  adminStudents,
  adminExport,
  adminStats,
  nextTvetCode,
  generateRandomCode,
};