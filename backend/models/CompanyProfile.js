const mongoose = require("mongoose");

const CompanyProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  companyName: { type: String, required: true },
  officialEmail: String,
  phone: String,
  address: String,
  district: String,
  sector: String,
  description: String,
  website: String,
  contactPerson: String,
  contactPosition: String,
  businessRegistrationNumber: { type: String, trim: true },
  supportedTrades: [{ type: String }],
  logoUrl: String,
  logoFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
  registrationDocumentFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
  verificationStatus: {
    type: String,
    enum: ["PENDING_VERIFICATION", "APPROVED", "REJECTED", "INFO_REQUESTED"],
    default: "PENDING_VERIFICATION",
  },
  verificationNotes: String,
  requestedInfo: String,
  verifiedAt: Date,
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  documents: [{ name: String, url: String, fileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" }, uploadedAt: { type: Date, default: Date.now } }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});
CompanyProfileSchema.index({ verificationStatus: 1 });
CompanyProfileSchema.pre("save", function (next) { this.updatedAt = new Date(); next(); });
module.exports = mongoose.model("CompanyProfile", CompanyProfileSchema);