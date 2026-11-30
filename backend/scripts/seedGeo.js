require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");

const Province = require("../models/Province");
const District = require("../models/District");
const School = require("../models/School");
const Trade = require("../models/Trade");
const { PROVINCES, DISTRICTS, TRADES, SCHOOLS } = require("../config/tvetData");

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
  for (const t of TRADES) {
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
  for (const s of SCHOOLS) {
    const district = DISTRICTS.find((d) => d.name === s.district);
    if (!district) throw new Error(`Unknown district ${s.district} for school ${s.name}`);
    const provinceCode = district.province;
    const provinceId = provinceIds[provinceCode];
    if (!provinceId) throw new Error(`Unknown province for district ${s.district}`);
    const provinceName = PROVINCES.find((p) => p.code === provinceCode)?.name || provinceCode;

    const tradeDocs = (s.trades || []).map((t) => {
      const tradeId = tradeIds[t.name];
      if (!tradeId) throw new Error(`Unknown trade ${t.name} for school ${s.name}`);
      return { tradeId, name: t.name, category: TRADES.find((x) => x.name === t.name)?.category, levels: t.levels };
    });

    const existing = await School.findOne({ code: s.code }).select("_id").lean();
    const base = {
      name: s.name,
      code: s.code,
      provinceId,
      provinceName,
      districtId: districtIds[district.code],
      district: s.district,
      sector: s.sector,
      location: s.location,
      ownership: s.ownership,
      trades: tradeDocs,
      active: true,
      verificationStatus: "APPROVED",
    };

    if (existing) {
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