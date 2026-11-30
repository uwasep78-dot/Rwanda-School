const mongoose = require("mongoose");
const StudentProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  institution: String,
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: "School" },
  schoolName: String,
  schoolCode: { type: String, uppercase: true, trim: true },
  provinceId: { type: mongoose.Schema.Types.ObjectId, ref: "Province" },
  province: String,
  districtId: { type: mongoose.Schema.Types.ObjectId, ref: "District" },
  district: String,
  admissionNumber: { type: String, trim: true },
  educationLevel: String,
  trade: String,
  tradeId: { type: mongoose.Schema.Types.ObjectId, ref: "Trade" },
  department: String,
  section: String,
  specialization: String,
  academicYear: String,
  province: String,
  district: String,
  studentIdDocumentFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
  verificationStatus: {
    type: String,
    enum: ["PENDING", "APPROVED", "REJECTED", "INFO_REQUESTED"],
    default: "PENDING",
  },
  verifiedAt: Date,
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  rejectionReason: String,
  requestedInfo: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});
StudentProfileSchema.index({ verificationStatus: 1 });
StudentProfileSchema.index({ trade: 1 });
StudentProfileSchema.index({ admissionNumber: 1 }, { unique: true, sparse: true });
module.exports = mongoose.model("StudentProfile", StudentProfileSchema);