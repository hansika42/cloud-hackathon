const mongoose = require("mongoose");

const eventLogSchema = new mongoose.Schema({
  vmId: { type: mongoose.Schema.Types.ObjectId, ref: "VM", required: true, index: true },
  vmName: { type: String, required: true },
  tenantId: { type: String, required: true, index: true },
  action: {
    type: String,
    enum: ["CREATE", "START", "STOP", "TERMINATE", "MIGRATE"],
    required: true
  },
  fromHostId: { type: String, default: null },
  toHostId: { type: String, default: null },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model("EventLog", eventLogSchema);