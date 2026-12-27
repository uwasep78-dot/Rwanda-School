const Province = require("../models/Province");
const District = require("../models/District");
const School = require("../models/School");
const Trade = require("../models/Trade");
const StudentProfile = require("../models/StudentProfile");
const CompanyProfile = require("../models/CompanyProfile");
const Internship = require("../models/Internship");

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function schoolDoc(s) {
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
    ownership: s.ownership || null,
    trades: (s.trades || []).map((t) => ({
      tradeId: t.tradeId ? t.tradeId.toString() : null,
      name: t.name,
      category: t.category || null,
      levels: t.levels || [],
    })),
    active: s.active,
    verificationStatus: s.verificationStatus,
  };
}

const provinces = async (req, res, next) => {
  try {
    const list = await Province.find({ active: { $ne: false } }).sort({ order: 1, name: 1 }).lean();
    res.json(list.map((p) => ({ id: p._id.toString(), name: p.name, code: p.code, order: p.order })));
  } catch (err) {
    next(err);
  }
};

const districts = async (req, res, next) => {
  try {
    const filter = { active: { $ne: false } };
    if (req.query.provinceId) filter.provinceId = req.query.provinceId;
    const list = await District.find(filter).sort({ order: 1, name: 1 }).lean();
    res.json(list.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      code: d.code,
      provinceId: d.provinceId.toString(),
      provinceName: d.provinceName,
    })));
  } catch (err) {
    next(err);
  }
};

const schools = async (req, res, next) => {
  try {
    const filter = { active: true };
    const conditions = [];

    // Older school records may have a province name or district but no provinceId.
    // Match all supported representations so the same directory is visible to every user.
    if (req.query.provinceId) {
      const [province, districts] = await Promise.all([
        Province.findById(req.query.provinceId).select("name").lean(),
        District.find({ provinceId: req.query.provinceId, active: true }).select("name").lean(),
      ]);
      const provinceMatches = [{ provinceId: req.query.provinceId }];
      if (province && province.name) {
        provinceMatches.push({ provinceName: new RegExp("^" + escapeRegex(province.name) + "$", "i") });
      }
      const districtNames = districts.map((district) => district.name).filter(Boolean);
      const districtIds = districts.map((district) => district._id);
      if (districtNames.length) provinceMatches.push({ district: { $in: districtNames } });
      if (districtIds.length) provinceMatches.push({ districtId: { $in: districtIds } });
      conditions.push({ $or: provinceMatches });
    }

    if (req.query.districtId) conditions.push({ districtId: req.query.districtId });

    if (req.query.type === "TVET") {
      conditions.push({ $or: [{ institutionType: "TVET" }, { institutionType: { $exists: false } }] });
    }

    if (req.query.q) {
      const query = new RegExp(escapeRegex(req.query.q), "i");
      conditions.push({
        $or: [
          { name: query },
          { district: query },
          { provinceName: query },
          { code: query },
          { officialIdentifier: query },
        ],
      });
    }

    if (conditions.length) filter.$and = conditions;

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 1000) : 1000;
    const list = await School.find(filter).sort({ name: 1 }).limit(limit).lean();
    res.json(list.map(schoolDoc));
  } catch (err) {
    next(err);
  }
};

const trades = async (req, res, next) => {
  try {
    const list = await Trade.find({ active: true }).sort({ name: 1 }).lean();
    res.json(list.map((t) => ({ id: t._id.toString(), name: t.name, category: t.category || null })));
  } catch (err) {
    next(err);
  }
};

const levels = async (req, res, next) => {
  try {
    res.json(["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"]);
  } catch (err) {
    next(err);
  }
};


const filters = async (req, res, next) => {
  try {
    const [companySectors, internshipSectors, internshipDistricts, districtDocs] = await Promise.all([
      CompanyProfile.distinct("sector", { verificationStatus: "APPROVED" }),
      Internship.distinct("sector", { status: "APPROVED" }),
      Internship.distinct("district", { status: "APPROVED" }),
      District.find({ active: true }).select("name").lean(),
    ]);
    const sectors = [...new Set([...companySectors, ...internshipSectors]
      .map((value) => String(value || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const districts = [...new Set([...districtDocs.map((d) => d.name), ...internshipDistricts]
      .map((value) => String(value || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    res.json({ sectors, districts });
  } catch (err) {
    next(err);
  }
};

// Full school directory for admin with student counts.
const adminDirectory = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.provinceId) filter.provinceId = req.query.provinceId;
    if (req.query.districtId) filter.districtId = req.query.districtId;
    if (req.query.status === "active") filter.active = true;
    if (req.query.status === "inactive") filter.active = false;
    if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), "i");
    const list = await School.find(filter).sort({ provinceName: 1, name: 1 }).limit(1000).lean();
    const studentCounts = await StudentProfile.aggregate([
      { $match: { schoolId: { $in: list.map((school) => school._id) } } },
      { $group: { _id: "$schoolId", count: { $sum: 1 } } },
    ]);
    const countsBySchool = new Map(studentCounts.map((entry) => [entry._id.toString(), entry.count]));
    const out = list.map((school) => ({
      ...schoolDoc(school),
      studentCount: countsBySchool.get(school._id.toString()) || 0,
    }));
    res.json(out);
  } catch (err) {
    next(err);
  }
};

module.exports = { provinces, districts, schools, trades, levels, filters, adminDirectory };
