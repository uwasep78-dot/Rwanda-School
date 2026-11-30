const mongoose = require("mongoose");

const paymentSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    momoPayeeName: { type: String, default: "InternConnect Rwanda" },
    momoPayeeNumber: { type: String, default: "0792227073" },
    momoUssd: { type: String, default: "*182*1*1#" },
    currency: { type: String, default: "RWF" },
    instructions: { type: String, default: "Pay the displayed amount from your MTN Mobile Money wallet, then upload the payment confirmation screenshot and the SMS you received." },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

paymentSettingSchema.statics.getSingleton = async function getSingleton() {
  const existing = await this.findOne({ key: "default" });
  if (existing) return existing;
  return this.create({ key: "default" });
};

module.exports = mongoose.model("PaymentSetting", paymentSettingSchema, "payment_settings");