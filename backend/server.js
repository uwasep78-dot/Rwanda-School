require("dotenv").config();
const { createApp } = require("./app");
const connectDB = require("./config/db");
const geoSeed = require("./scripts/seedGeo");
const { ensureConfiguredAdmin } = require("./services/adminBootstrap");

const app = createApp();
const PORT = process.env.PORT || 8080;

connectDB()
  .then(async () => {
    // Ensure the canonical Rwanda province, district, school and trade directory exists.
    // These upserts are idempotent and keep student registration selectors populated.
    const provinces = await geoSeed.seedProvinces();
    const districts = await geoSeed.seedDistricts(provinces.ids);
    const trades = await geoSeed.seedTrades();
    const schools = await geoSeed.seedSchools(provinces.ids, districts.ids, trades.ids);
    const admin = await ensureConfiguredAdmin();
    console.log("Geo directory ready:", JSON.stringify({ provinces: provinces.total, districts: districts.total, trades: trades.total, schools }));
    console.log("Admin bootstrap status:", admin.status);
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(() => {
    console.error("Server startup aborted because MongoDB is unavailable.");
    process.exit(1);
  });