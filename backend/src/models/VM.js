const mongoose = require("mongoose");

const vmSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    tenantId: { type: String, required: true, index: true },
    hostId: { type: String, required: true },
    vcpu: { type: Number, required: true, min: 1 },
    ramGB: { type: Number, required: true, min: 1 },
    osImage: { type: String, required: true },
    state: {
      type: String,
      enum: ["Running", "Stopped", "Terminated"],
      default: "Running"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("VM", vmSchema);