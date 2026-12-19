const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

require("dotenv").config();
const mongoose = require("mongoose");
const VM = require("./models/VM");
const EventLog = require("./models/EventLog");
const Host = require("./models/Host");

async function reset() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    await VM.deleteMany({});
    await EventLog.deleteMany({});
    await Host.updateMany({}, { status: "active" });

    console.log("Clean restart done: VMs and EventLogs cleared, all 4 hosts set to active.");
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Reset error:", err);
    process.exit(1);
  }
}

reset();