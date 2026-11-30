const mongoose = require("mongoose");

const applicationDocumentSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "Application", required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset", required: true },
    type: {
      type: String,
      enum: ["INTRODUCTION_LETTER", "OTHER"],
      default: "OTHER",
    },
    name: String,
    size: Number,
    mimeType: String,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

applicationDocumentSchema.index({ applicationId: 1, type: 1 });

module.exports = mongoose.model("ApplicationDocument", applicationDocumentSchema, "application_documents");