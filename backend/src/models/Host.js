const mongoose = require("mongoose");

const hostSchema = new mongoose.Schema(
  {
    hostId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    physicalCores: { type: Number, required: true },
    ramGB: { type: Number, required: true },
    virtualCores: { type: Number, required: true },
    status: { type: String, enum: ["active", "powered_off"], default: "active" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Host", hostSchema);