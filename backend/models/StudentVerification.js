const mongoose = require("mongoose");

const studentVerificationSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "StudentProfile", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    documentFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    snapshot: {
      institution: String,
      schoolId: { type: mongoose.Schema.Types.ObjectId, ref: "School" },
      schoolName: String,
      schoolCode: String,
      province: String,
      district: String,
      admissionNumber: String,
      educationLevel: String,
      trade: String,
      department: String,
      section: String,
      specialization: String,
      academicYear: String,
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

studentVerificationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("StudentVerification", studentVerificationSchema, "student_verifications");