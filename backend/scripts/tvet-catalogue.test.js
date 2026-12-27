const assert = require("node:assert/strict");
const { DISTRICTS, SCHOOLS, CURATED_OFFICIAL_IDS } = require("../config/tvetData");
const snapshot = require("../config/tvetInstitutions.json");

const districtByName = new Map(DISTRICTS.map((district) => [district.name, district]));
const sourceProvinceByCode = {
  NOR: "North",
  SOU: "South",
  EAS: "East",
  WES: "West",
  KIG: "Kigali City",
};
const officialIds = new Set();
const officialCodes = new Set();
const districtsWithInstitutions = new Set();
const officialSchoolsById = new Map();

assert.ok(snapshot.verifiedAt, "official TVET snapshot includes its verification date");
assert.ok(snapshot.sourceUrl, "official TVET snapshot includes its source URL");

for (const institution of snapshot.institutions) {
  assert.ok(institution.name, "official institution has a name");
  assert.ok(institution.officialIdentifier, `${institution.name} has an official identifier`);
  assert.ok(!officialIds.has(institution.officialIdentifier), `official identifier ${institution.officialIdentifier} is unique`);
  officialIds.add(institution.officialIdentifier);

  const district = districtByName.get(institution.district);
  assert.ok(district, `${institution.name} refers to a known district`);
  assert.equal(institution.province, sourceProvinceByCode[district.province], `${institution.name} province matches its district`);
  assert.ok(["PUBLIC", "PRIVATE", "GOVERNMENT_AIDED"].includes(institution.ownership), `${institution.name} has a supported ownership status`);
  assert.ok(["TSS", "VTC"].includes(institution.directoryType), `${institution.name} has a supported institution type`);
  assert.ok(["Standalone TVET", "TVET Wing"].includes(institution.directoryCategory), `${institution.name} is identified as a standalone school or TVET wing`);

  const code = `TVET-RTB-${institution.officialIdentifier}`;
  assert.ok(code.length <= 20, `${institution.name} has a valid internal verification code`);
  assert.ok(!officialCodes.has(code), `internal verification code ${code} is unique`);
  officialCodes.add(code);
  districtsWithInstitutions.add(institution.district);
  officialSchoolsById.set(institution.officialIdentifier, institution);
}

assert.equal(districtsWithInstitutions.size, DISTRICTS.length, "the official catalogue covers every district");
for (const district of DISTRICTS) {
  assert.ok(districtsWithInstitutions.has(district.name), `${district.name} has at least one official TVET institution`);
}

const curatedCodes = new Set(SCHOOLS.map((school) => school.code));
assert.equal(curatedCodes.size, SCHOOLS.length, "curated verification codes are unique");
const allCodes = [...curatedCodes, ...officialCodes];
assert.equal(new Set(allCodes).size, allCodes.length, "official and curated verification codes do not collide");
assert.equal(Object.keys(CURATED_OFFICIAL_IDS).length, new Set(Object.values(CURATED_OFFICIAL_IDS)).size, "curated official identifiers are unique");
for (const [code, officialIdentifier] of Object.entries(CURATED_OFFICIAL_IDS)) {
  const curated = SCHOOLS.find((school) => school.code === code);
  const official = officialSchoolsById.get(officialIdentifier);
  assert.ok(curated, `official alias ${code} points to a curated institution`);
  assert.ok(official, `curated institution ${code} points to a current official record`);
  assert.equal(curated.district, official.district, `${curated.name} district matches its official record`);
}

console.log(`TVET catalogue tests passed (${snapshot.institutions.length} institutions across ${districtsWithInstitutions.size} districts).`);
