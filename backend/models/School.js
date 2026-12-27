const mongoose = require("mongoose");

const schoolTradeSchema = new mongoose.Schema(
  {
    tradeId: { type: mongoose.Schema.Types.ObjectId, ref: "Trade" },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    levels: [{ type: String, trim: true }],
  },
  { _id: true }
);

const schoolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 4, maxlength: 20 },
    officialIdentifier: { type: String, trim: true, sparse: true },
    directoryKey: { type: String, trim: true, unique: true, sparse: true },
    institutionType: { type: String, enum: ["TVET", "GENERAL", "HLI", "OTHER"], default: "TVET", index: true },
    directoryType: { type: String, enum: ["TSS", "VTC", "POLYTECHNIC", "OTHER"] },
    directoryCategory: { type: String, trim: true },
    directorySource: { type: String, trim: true },
    directorySourceUrl: { type: String, trim: true },
    directoryLastVerifiedAt: { type: Date },
    provinceId: { type: mongoose.Schema.Types.ObjectId, ref: "Province", index: true },
    provinceName: { type: String, trim: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: "District", index: true },
    district: { type: String, trim: true },
    sector: { type: String, trim: true },
    location: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    website: { type: String, trim: true },
    ownership: { type: String, enum: ["PUBLIC", "PRIVATE", "GOVERNMENT_AIDED", "OTHER"], default: "PUBLIC" },
    trades: [schoolTradeSchema],
    active: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "APPROVED",
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

schoolSchema.index({ name: 1 });
schoolSchema.index({ districtId: 1, active: 1 });
schoolSchema.index({ provinceId: 1, districtId: 1 });

module.exports = mongoose.model("School", schoolSchema, "schools");
module.exports.schoolTradeSchema = schoolTradeSchema;