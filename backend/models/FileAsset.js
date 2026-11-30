const mongoose = require("mongoose");

const FILE_CATEGORIES = [
  "logo",
  "document",
  "student_id",
  "company_registration",
  "introduction_letter",
  "application_document",
  "payment_screenshot",
  "payment_sms",
  "chat",
];

const fileAssetSchema = new mongoose.Schema(
  {
    storedName: { type: String, required: true, unique: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    category: { type: String, required: true, enum: FILE_CATEGORIES },
    visibility: { type: String, enum: ["public", "private"], default: "private" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    sha256: { type: String },
  },
  { timestamps: true }
);

fileAssetSchema.index({ ownerId: 1, category: 1 });
fileAssetSchema.index({ category: 1 });

module.exports = mongoose.model("FileAsset", fileAssetSchema, "file_assets");
module.exports.FILE_CATEGORIES = FILE_CATEGORIES;