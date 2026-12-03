const mongoose = require("mongoose");

const companyVerificationSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyProfile", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    logoFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    registrationDocumentFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    snapshot: {
      companyName: String,
      officialEmail: String,
      phone: String,
      address: String,
      district: String,
      sector: String,
      description: String,
      website: String,
      businessRegistrationNumber: String,
      supportedTrades: [String],
      contactPerson: String,
      contactPosition: String,
    },
    aiAssessment: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "INFO_REQUESTED"],
      default: "PENDING",
    },
    submittedAt: { type: Date, default: Date.now },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    decisionNotes: String,
    requestedInfo: String,
    history: [
      {
        status: String,
        notes: String,
        requestedInfo: String,
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

companyVerificationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("CompanyVerification", companyVerificationSchema, "company_verifications");