const mongoose = require("mongoose");

const SubscriptionPlanSchema = new mongoose.Schema({ name: { type: String, required: true }, monthlyPrice: { type: Number, required: true }, currency: { type: String, default: "RWF" }, maxVacancies: { type: Number, required: true }, durationDays: { type: Number, default: 30 }, description: String, active: { type: Boolean, default: true }, createdAt: { type: Date, default: Date.now }, updatedAt: { type: Date, default: Date.now } });
const SubscriptionPlan = mongoose.model("SubscriptionPlan", SubscriptionPlanSchema);

const CompanySubscriptionSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyProfile", required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionPlan", required: true },
  status: { type: String, enum: ["PENDING", "ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"], default: "PENDING" },
  startDate: Date,
  expiryDate: Date,
  activatedAt: Date,
  activatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  suspensionReason: String,
  planSnapshot: { name: String, monthlyPrice: Number, currency: String, maxVacancies: Number, durationDays: Number },
  vacanciesUsed: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});
CompanySubscriptionSchema.index({ companyId: 1, status: 1 });
CompanySubscriptionSchema.index({ status: 1, expiryDate: 1 });
const CompanySubscription = mongoose.model("CompanySubscription", CompanySubscriptionSchema);

const PaymentSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyProfile", required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanySubscription" },
  internshipId: { type: mongoose.Schema.Types.ObjectId, ref: "Internship" },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionPlan" },
  purpose: { type: String, enum: ["SUBSCRIPTION", "VACANCY"], default: "VACANCY" },
  amount: { type: Number, required: true },
  currency: { type: String, default: "RWF" },
  paymentMethod: { type: String, default: "MTN_MOMO" },
  payerPhone: String,
  reference: { type: String, trim: true },
  transactionId: String,
  proofUrl: String,
  evidence: {
    screenshotFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    smsText: String,
    smsFileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" },
    submittedAt: Date,
  },
  providerStatus: { type: String, default: "NOT_VERIFIED" },
  status: { type: String, enum: ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "EXPIRED"], default: "PENDING" },
  rejectionReason: String,
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date,
  createdAt: { type: Date, default: Date.now },
});
PaymentSchema.index({ reference: 1 }, { unique: true, sparse: true });
PaymentSchema.index({ status: 1, createdAt: -1 });
PaymentSchema.index({ companyId: 1, createdAt: -1 });
const Payment = mongoose.model("Payment", PaymentSchema);

const NotificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: String,
  message: String,
  type: String,
  category: { type: String, default: "GENERAL" },
  entityType: String,
  entityId: mongoose.Schema.Types.Mixed,
  meta: mongoose.Schema.Types.Mixed,
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
const Notification = mongoose.model("Notification", NotificationSchema);

const ConversationSchema = new mongoose.Schema({ participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], lastMessage: String, lastMessageAt: Date, createdAt: { type: Date, default: Date.now } });
ConversationSchema.index({ participants: 1, lastMessageAt: -1 });
const Conversation = mongoose.model("Conversation", ConversationSchema);

const MessageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  content: String,
  attachments: [{ fileId: { type: mongoose.Schema.Types.ObjectId, ref: "FileAsset" }, name: String, size: Number, mimeType: String, url: String }],
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  createdAt: { type: Date, default: Date.now },
});
MessageSchema.index({ conversationId: 1, createdAt: 1 });
const Message = mongoose.model("Message", MessageSchema);

const SavedInternshipSchema = new mongoose.Schema({ studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, internshipId: { type: mongoose.Schema.Types.ObjectId, ref: "Internship", required: true }, createdAt: { type: Date, default: Date.now } });
SavedInternshipSchema.index({ studentId: 1, internshipId: 1 }, { unique: true });
const SavedInternship = mongoose.model("SavedInternship", SavedInternshipSchema);

module.exports = { SubscriptionPlan, CompanySubscription, Payment, Notification, Conversation, Message, SavedInternship };