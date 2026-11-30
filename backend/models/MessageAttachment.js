const mongoose = require("mongoose");

const messageAttachmentSchema = new mongoose.Schema(
  {
    messageId: { type: mongoose.Schema.Types.ObjectId, ref: "Message", required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset", required: true },
    name: String,
    size: Number,
    mimeType: String,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("MessageAttachment", messageAttachmentSchema, "message_attachments");