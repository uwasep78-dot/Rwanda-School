require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");

const User = require("../models/User");
const Trade = require("../models/Trade");
const { SubscriptionPlan } = require("../models/AllModels");

const DEFAULT_TRADES = [
  "Software Development","Computer Systems and Architecture","Computer Systems and Networks","Networking","Computer Application",
  "Electrical Technology","Domestic Electricity","Industrial Electricity","Electronics","Electronic Services",
  "Construction","Building Technology","Masonry","Concrete Masonry","Civil Construction","Carpentry","Painting and Decoration","Plumbing",
  "Automotive Technology","Automobile Engine Technology","Automobile Body Work Technology",
  "Welding and Metal Fabrication","Production and Manufacturing Technology",
  "Hospitality","Culinary Arts","Food and Beverage Services","Room Division Management","Tourism",
  "Hairdressing","Tailoring and Fashion Design","Leather Craft",
  "Accounting","Business Services","Secretarial and Office Management",
  "Agriculture","Crop Production","Animal Husbandry","Food Processing","Irrigation Technology","Agri-Mechanization",
  "Land Surveying","Quantity Surveying",
  "Laboratory Technology","Forestry and Wood Technology","Forest Resources Management","Horticulture Technology",
  "Nursing","Community Health",
  "Early Childhood Education","Graphic Design"
];

const DEFAULT_PLANS = [
  { name: "Basic", monthlyPrice: 50000, currency: "RWF", maxVacancies: 3, durationDays: 30, description: "Post up to 3 vacancies for 30 days", active: true },
  { name: "Standard", monthlyPrice: 100000, currency: "RWF", maxVacancies: 10, durationDays: 30, description: "Post up to 10 vacancies for 30 days", active: true },
  { name: "Premium", monthlyPrice: 200000, currency: "RWF", maxVacancies: 50, durationDays: 30, description: "Post up to 50 vacancies for 30 days", active: true },
];

async function seed() {
  await connectDB();
  let tradesCreated = 0;
  for (const name of DEFAULT_TRADES) {
    const r = await Trade.updateOne({ name }, { $setOnInsert: { name, active: true } }, { upsert: true });
    if (r.upsertedCount) tradesCreated += 1;
  }

  let plansCreated = 0;
  for (const plan of DEFAULT_PLANS) {
    const r = await SubscriptionPlan.updateOne({ name: plan.name }, { $setOnInsert: plan }, { upsert: true });
    if (r.upsertedCount) plansCreated += 1;
  }

  let adminStatus = "skipped";
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const fullName = (process.env.ADMIN_FULL_NAME || "Platform Admin").trim();
  const phone = (process.env.ADMIN_PHONE || "").trim();
  if (email) {
    const existing = await User.findOne({ email });
    if (existing) {
      existing.role = "PLATFORM_ADMIN";
      existing.enabled = true;
      if (password) {
        if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
          throw new Error("ADMIN_PASSWORD must be 12-72 bytes when resetting an existing admin password");
        }
        existing.passwordHash = await bcrypt.hash(password, 12);
        adminStatus = `promoted ${email} and securely reset password`;
      } else {
        adminStatus = `promoted ${email} (existing password preserved)`;
      }
      await existing.save();
    } else if (password && phone) {
      if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
        throw new Error("ADMIN_PASSWORD must be 12-72 bytes");
      }
      await User.create({ fullName, email, phone, passwordHash: await bcrypt.hash(password, 10), role: "PLATFORM_ADMIN", enabled: true });
      adminStatus = `created ${email}`;
    } else {
      throw new Error("ADMIN_PASSWORD and ADMIN_PHONE are required only when creating a new admin user");
    }
  } else {
    adminStatus = "skipped (set ADMIN_EMAIL to promote or ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PHONE to create)";
  }

  console.log(`Seed complete. trades:+${tradesCreated}, plans:+${plansCreated}, admin:${adminStatus}`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
