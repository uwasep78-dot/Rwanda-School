const mongoose = require("mongoose");
const TradeSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  category: { type: String, enum: ["ICT", "Engineering", "Construction", "Hospitality", "Business", "Health", "Agriculture", "Other"], default: "Other" },
  description: { type: String },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});
module.exports = mongoose.model("Trade", TradeSchema);
