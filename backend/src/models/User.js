const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "tenant"], default: "tenant" },
    tenantId: { type: String, required: true, trim: true } // e.g., "ADMIN", "CSE-A", "TEAM-1"
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);