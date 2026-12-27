require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");

const Province = require("../models/Province");
const District = require("../models/District");
const School = require("../models/School");
const Trade = require("../models/Trade");
const { PROVINCES, DISTRICTS, TRADES, SCHOOLS, CURATED_OFFICIAL_IDS } = require("../config/tvetData");
const tvetSnapshot = require("../config/tvetInstitutions.json");

const OFFICIAL_TVET_SCHOOLS = tvetSnapshot.institutions.map((school) => ({
  ...school,
  code: `TVET-RTB-${school.officialIdentifier}`,
  institutionType: "TVET",
  directorySource: tvetSnapshot.source,
  directorySourceUrl: tvetSnapshot.sourceUrl,
  directoryLastVerifiedAt: new Date(tvetSnapshot.verifiedAt),
}));

const codeFor = (provinceCode, seq) => `TVET-${provinceCode}-${String(seq).padStart(4, "0")}`;

async function seedProvinces() {
  const provinceIds = {};
  let created = 0;
  for (const p of PROVINCES) {
    const doc = await Province.findOneAndUpdate(
      { code: p.code },
      { $set: { name: p.name, order: p.order, active: true } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    provinceIds[p.code] = doc._id;
    created += 1;
  }
  return { total: created, ids: provinceIds };
}

async function seedDistricts(provinceIds) {
  const districtIds = {};
  let created = 0;
  for (const d of DISTRICTS) {
    const provinceId = provinceIds[d.province];
    if (!provinceId) throw new Error(`Unknown province code ${d.province} for district ${d.name}`);
    const provinceName = PROVINCES.find((p) => p.code === d.province)?.name || d.province;
    await District.updateOne(
      { provinceId, name: d.name },
      { $set: { name: d.name, code: d.code, provinceId, provinceName, active: true } },
      { upsert: true }
    );
    const doc = await District.findOne({ provinceId, name: d.name }).select("_id").lean();
    districtIds[d.code] = doc._id;
    created += 1;
  }
  return { total: created, ids: districtIds };
}

async function seedTrades() {
  const tradeIds = {};
  let created = 0;
  const officialPrograms = [...new Set(OFFICIAL_TVET_SCHOOLS.flatMap((school) => school.programmes))];
  const trades = [
    ...TRADES,
    ...officialPrograms
      .filter((name) => !TRADES.some((trade) => trade.name === name))
      .map((name) => ({ name, category: "Other" })),
  ];
  for (const t of trades) {
    const existing = await Trade.findOne({ name: t.name }).select("_id").lean();
    let doc = existing;
    if (!doc) {
      doc = await Trade.create({ name: t.name, category: t.category, active: true });
      created += 1;
    }
    tradeIds[t.name] = doc._id;
  }
  return { total: created, ids: tradeIds };
}

async function seedSchools(provinceIds, districtIds, tradeIds) {
  let created = 0;
  let updated = 0;
  const schools = [
    ...SCHOOLS.map((school) => ({
      ...school,
      officialIdentifier: CURATED_OFFICIAL_IDS[school.code],
    })),
    ...OFFICIAL_TVET_SCHOOLS,
  ];
  for (const s of schools) {
    const district = DISTRICTS.find((d) => d.name === s.district);
    if (!district) throw new Error(`Unknown district ${s.district} for school ${s.name}`);
    const provinceCode = district.province;
    const provinceId = provinceIds[provinceCode];
    if (!provinceId) throw new Error(`Unknown province for district ${s.district}`);
    const provinceName = PROVINCES.find((p) => p.code === provinceCode)?.name || provinceCode;

    const configuredTrades = s.programmes
      ? s.programmes.map((name) => ({ name, levels: [] }))
      : s.trades || [];
    const tradeDocs = configuredTrades.map((t) => {
      const tradeId = tradeIds[t.name];
      if (!tradeId) throw new Error(`Unknown trade ${t.name} for school ${s.name}`);
      const tradeCategory = TRADES.find((x) => x.name === t.name)?.category || "Other";
      return { tradeId, name: t.name, category: tradeCategory, levels: t.levels || [] };
    });

    let existing = s.officialIdentifier
      ? await School.findOne({ officialIdentifier: s.officialIdentifier }).select("_id code trades").lean()
      : null;
    if (!existing) existing = await School.findOne({ code: s.code }).select("_id code trades").lean();
    const shouldKeepConfiguredTrades = s.programmes && existing && Array.isArray(existing.trades);
    const base = {
      name: s.name,
      code: s.code,
      officialIdentifier: s.officialIdentifier,
      institutionType: s.institutionType || "TVET",
      directoryType: s.directoryType,
      directoryCategory: s.directoryCategory,
      directorySource: s.directorySource,
      directorySourceUrl: s.directorySourceUrl,
      directoryLastVerifiedAt: s.directoryLastVerifiedAt,
      provinceId,
      provinceName,
      districtId: districtIds[district.code],
      district: s.district,
      sector: s.sector,
      location: s.location,
      ownership: s.ownership,
      trades: shouldKeepConfiguredTrades ? existing.trades : tradeDocs,
      active: existing ? existing.active !== false : true,
      verificationStatus: existing && existing.verificationStatus ? existing.verificationStatus : "APPROVED",
    };

    if (existing) {
      if (existing.code !== s.code) delete base.code;
      await School.updateOne({ _id: existing._id }, { $set: base });
      updated += 1;
    } else {
      await School.create(base);
      created += 1;
    }
  }
  return { created, updated };
}

async function run() {
  await connectDB();
  const provinceRes = await seedProvinces();
  const districtRes = await seedDistricts(provinceRes.ids);
  const tradeRes = await seedTrades();
  const schoolRes = await seedSchools(provinceRes.ids, districtRes.ids, tradeRes.ids);

  console.log("Geo/TVET seed summary:", JSON.stringify({
    provinces: provinceRes.total,
    districts: districtRes.total,
    trades: tradeRes.total,
    schools: schoolRes,
  }, null, 2));
  await mongoose.disconnect();
}

if (require.main === module) {
  run().catch((err) => {
    console.error("Geo seed failed:", err.message);
    process.exit(1);
  });
}

module.exports = { run, seedProvinces, seedDistricts, seedTrades, seedSchools, codeFor };