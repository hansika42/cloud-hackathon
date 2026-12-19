const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const config = require("./config/systemConfig");
const Host = require("./models/Host");
const User = require("./models/User");

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB for seeding...");

    // 1. Seed the 4 physical hosts using systemConfig.js
    const virtualCores = Math.floor(config.HOST_PHYSICAL_CORES * config.CPU_OVERCOMMIT_RATIO);
    for (let i = 1; i <= config.PHYSICAL_HOSTS; i++) {
      const hostId = `Host-${i}`;
      await Host.findOneAndUpdate(
        { hostId },
        {
          hostId,
          name: `ABES Physical Server ${i}`,
          physicalCores: config.HOST_PHYSICAL_CORES,
          ramGB: config.HOST_RAM_GB,
          virtualCores,
          status: "active"
        },
        { upsert: true, new: true }
      );
    }
    console.log(`Seeded ${config.PHYSICAL_HOSTS} hosts (${config.HOST_PHYSICAL_CORES} cores / ${virtualCores} vCPU / ${config.HOST_RAM_GB} GB RAM each).`);

    // 2. Seed Admin & Demo Tenant accounts
    const adminHash = await bcrypt.hash("admin123", 10);
    await User.findOneAndUpdate(
      { email: "admin@nimbuslab.local" },
      {
        name: "NimbusLab Admin",
        email: "admin@nimbuslab.local",
        passwordHash: adminHash,
        role: "admin",
        tenantId: "ADMIN"
      },
      { upsert: true, new: true }
    );

    const tenantHash = await bcrypt.hash("tenant123", 10);
    await User.findOneAndUpdate(
      { email: "tenant1@nimbuslab.local" },
      {
        name: "CSE Lab Group 1",
        email: "tenant1@nimbuslab.local",
        passwordHash: tenantHash,
        role: "tenant",
        tenantId: "TENANT-1"
      },
      { upsert: true, new: true }
    );

    console.log("Seeded users:");
    console.log("  Admin  -> admin@nimbuslab.local / admin123");
    console.log("  Tenant -> tenant1@nimbuslab.local / tenant123");

    await mongoose.disconnect();
    console.log("Seeding complete!");
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  }
}

seed();