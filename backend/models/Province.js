const mongoose = require("mongoose");

const provinceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 2, maxlength: 8 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

provinceSchema.index({ order: 1, name: 1 });

module.exports = mongoose.model("Province", provinceSchema, "provinces");