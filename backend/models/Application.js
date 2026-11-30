const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    studentEmail: { type: String, required: true, trim: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    companyUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    internshipId: { type: String, required: true, trim: true },
    status: { type: String, default: "SUBMITTED" },
    coverLetter: { type: String, trim: true },
    skills: { type: String, trim: true },
    phone: { type: String, trim: true },
    message: { type: String, trim: true },
    introLetterFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    documents: [
      {
        type: { type: String, enum: ["INTRODUCTION_LETTER", "OTHER"], default: "OTHER" },
        fileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
        name: String,
        size: Number,
        mimeType: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    verifiedSnapshot: {
      trade: String,
      institution: String,
      educationLevel: String,
      admissionNumber: String,
    },
  },
  { timestamps: true }
);

applicationSchema.index(
  { studentEmail: 1, internshipId: 1 },
  { unique: true, name: "student_internship_unique" }
);
applicationSchema.index({ internshipId: 1, createdAt: -1 });

module.exports = mongoose.model("Application", applicationSchema, "applications");