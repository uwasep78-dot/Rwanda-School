#!/usr/bin/env node
/**
 * Import an official Rwanda TVET directory CSV into MongoDB.
 * Required columns: institution, province, district, type, status
 * Optional columns: officialIdentifier, sourceUrl
 *
 * Government identifiers are never fabricated. Missing identifiers are kept
 * empty; the code field is an internal Interconnect identifier only.
 *
 * Run from backend/: node scripts/importTvetDirectory.js /path/to/official.csv
 */
require("dotenv").config();
const fs = require("fs");
const crypto = require("crypto");
const mongoose = require("mongoose");
const School = require("../models/School");
const Province = require("../models/Province");
const District = require("../models/District");

const DEFAULT_SOURCE_URL = "https://www.nesa.gov.rw/fileadmin/user_upload/NESA/Ressources/Reports/TVET_Quality_Audit_Report_2022-_2023.pdf";

function parseCsv(input) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { value += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else value += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(value.trim()); value = ""; }
    else if (ch === "\n") { row.push(value.trim()); rows.push(row); row = []; value = ""; }
    else if (ch !== "\r") value += ch;
  }
  if (value.length || row.length) { row.push(value.trim()); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows.shift().map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  return rows.filter((r) => r.some((v) => v)).map((r) =>
    Object.fromEntries(headers.map((h, i) => [h, r[i] || ""]))
  );
}

function normalize(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function internalCode(name, district) {
  const input = normalize(name) + "|" + normalize(district);
  const digest = crypto.createHash("sha256").update(input).digest("hex").slice(0, 14).toUpperCase();
  return "TVET-" + digest;
}
function ownership(status) {
  const value = normalize(status);
  if (value.includes("government aided") || value.includes("gov aided")) return "GOVERNMENT_AIDED";
  if (value.includes("private")) return "PRIVATE";
  if (value.includes("public")) return "PUBLIC";
  return "OTHER";
}
function directoryType(type) {
  const value = normalize(type).toUpperCase();
  if (value === "TSS" || value.includes("TECHNICAL SECONDARY")) return "TSS";
  if (value === "VTC" || value.includes("VOCATIONAL TRAINING")) return "VTC";
  if (value.includes("POLYTECHNIC") || value === "IPRC") return "POLYTECHNIC";
  throw new Error("Unsupported institution type: " + type);
}

async function main() {
  const csvPath = process.argv[2];
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!csvPath) throw new Error("Pass the path to an official CSV export.");
  if (!mongoUri) throw new Error("Set MONGODB_URI or MONGO_URI in the backend environment.");
  const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
  if (!rows.length) throw new Error("The CSV contains no institution rows.");

  await mongoose.connect(mongoUri);
  const provinces = await Province.find({}).lean();
  const districts = await District.find({}).lean();
  const provinceMap = new Map(provinces.map((p) => [normalize(p.name.replace(/ province$/i, "")), p]));
  const districtMap = new Map(districts.map((d) => [normalize(d.name), d]));
  const operations = [];
  const seen = new Set();

  for (const row of rows) {
    const name = row.institution || row.institution_name || row.school_name || row.name;
    const provinceName = row.province;
    const districtName = row.district;
    const type = directoryType(row.type || row.institution_type);
    if (!name || !provinceName || !districtName) throw new Error("Each row must include institution, province, and district.");
    const key = normalize(name) + "|" + normalize(districtName);
    if (seen.has(key)) continue;
    seen.add(key);

    const province = provinceMap.get(normalize(provinceName.replace(/ province$/i, "")));
    const district = districtMap.get(normalize(districtName));
    const officialIdentifier = row.officialidentifier || row.official_id || row.school_code || "";
    const sourceUrl = row.sourceurl || row.source_url || DEFAULT_SOURCE_URL;
    const record = {
      name: name.trim(),
      code: internalCode(name, districtName),
      officialIdentifier: officialIdentifier.trim() || undefined,
      directoryKey: "nesa:" + crypto.createHash("sha256").update(key).digest("hex"),
      institutionType: "TVET",
      directoryType: type,
      directorySource: "NESA / Government of Rwanda",
      directorySourceUrl: sourceUrl,
      directoryLastVerifiedAt: new Date(),
      provinceName: province ? province.name : provinceName.trim(),
      district: district ? district.name : districtName.trim(),
      provinceId: province ? province._id : undefined,
      districtId: district ? district._id : undefined,
      ownership: ownership(row.status || row.ownership),
      active: true,
      verificationStatus: "APPROVED",
    };
    operations.push({
      updateOne: {
        filter: { directoryKey: record.directoryKey },
        update: { $set: record },
        upsert: true,
      },
    });
  }

  if (!operations.length) throw new Error("No valid TVET institutions were found.");
  const result = await School.bulkWrite(operations, { ordered: false });
  process.stdout.write(JSON.stringify({
    rowsRead: rows.length,
    uniqueInstitutions: operations.length,
    inserted: result.upsertedCount || 0,
    updated: result.modifiedCount || 0,
    source: "NESA / Government of Rwanda",
  }, null, 2) + "\n");
  await mongoose.disconnect();
}

main().catch(async (error) => {
  process.stderr.write(error.message + "\n");
  try { await mongoose.disconnect(); } catch {}
  process.exitCode = 1;
});
