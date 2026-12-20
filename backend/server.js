require("dotenv").config();
const { createApp } = require("./app");
const connectDB = require("./config/db");
const { ensureConfiguredAdmin } = require("./services/adminBootstrap");
const Province = require("./models/Province");
const District = require("./models/District");
const { PROVINCES, DISTRICTS } = require("./config/tvetData");

const app = createApp();
const PORT = process.env.PORT || 8080;

// Idempotently ensure the public Rwanda province/district directory exists.
// This only upserts directory records; it does not overwrite schools or user data.
async function ensureGeoDirectory() {
  const provinceIds = new Map();

  for (const province of PROVINCES) {
    const doc = await Province.findOneAndUpdate(
      { code: province.code },
      { $set: { name: province.name, order: province.order, active: true } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).select("_id").lean();
    provinceIds.set(province.code, doc._id);
  }

  for (const district of DISTRICTS) {
    const provinceId = provinceIds.get(district.province);
    const provinceName = PROVINCES.find((p) => p.code === district.province)?.name;
    if (!provinceId || !provinceName) {
      throw new Error(`Unknown province mapping for district ${district.name}`);
    }
    await District.updateOne(
      { provinceId, name: district.name },
      { $set: { name: district.name, code: district.code, provinceId, provinceName, active: true } },
      { upsert: true }
    );
  }

  console.log(`Rwanda geo directory ready: ${PROVINCES.length} provinces, ${DISTRICTS.length} districts.`);
}

connectDB()
  .then(async () => {
    await ensureGeoDirectory();
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);

      // Admin bootstrap is optional and must not prevent the API from serving requests.
      ensureConfiguredAdmin()
        .then((admin) => {
          console.log("Admin bootstrap status:", admin.status);
        })
        .catch((err) => {
          console.error("Admin bootstrap failed:", err.stack || err.message);
        });
    });
  })
  .catch((err) => {
    console.error(
      "MongoDB connection or directory initialization failed; API not started:",
      err.stack || err.message
    );
    process.exit(1);
  });
