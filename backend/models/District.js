const mongoose = require("mongoose");

const districtSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true, minlength: 2, maxlength: 10 },
    provinceId: { type: mongoose.Schema.Types.ObjectId, ref: "Province", required: true, index: true },
    provinceName: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

districtSchema.index({ provinceId: 1, name: 1 }, { unique: true });
districtSchema.index({ name: 1 });

module.exports = mongoose.model("District", districtSchema, "districts");