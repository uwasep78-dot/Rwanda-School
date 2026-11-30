const mongoose = require("mongoose");

const internshipSchema = new mongoose.Schema(
  {
    companySupervisorEmail: { type: String, required: true, trim: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyProfile", index: true },
    logoFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    title: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    programme: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    sector: { type: String, trim: true },
    district: { type: String, trim: true },
    requirements: { type: String, trim: true },
    requiredQualifications: { type: String, trim: true },
    skills: [{ type: String }],
    additionalRequirements: { type: String, trim: true },
    duration: { type: String, trim: true },
    trade: { type: String, required: true, trim: true },
    targetTrades: [{ type: String }],
    targetEducationLevels: [{ type: String }],
    minEducationLevel: { type: String, trim: true },
    vacancies: { type: Number, default: 1, min: 1 },
    filledVacancies: { type: Number, default: 0 },
    deadline: { type: Date },
    status: {
      type: String,
      enum: ["PENDING_PAYMENT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "CLOSED", "FULLY_OCCUPIED", "EXPIRED"],
      default: "PENDING_PAYMENT"
    },
    adminNotes: { type: String },
    rejectionReason: { type: String },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment" },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
    publishedAt: Date,
  },
  { timestamps: true }
);

internshipSchema.index({ status: 1 });
internshipSchema.index({ companySupervisorEmail: 1 });
internshipSchema.index({ trade: 1 });
internshipSchema.index({ targetTrades: 1 });
internshipSchema.index({ sector: 1 });
internshipSchema.index({ district: 1 });
internshipSchema.index({ companyName: 1 });

module.exports = mongoose.model("Internship", internshipSchema, "internships");