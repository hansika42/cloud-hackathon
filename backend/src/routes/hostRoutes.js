const express = require("express");
const Host = require("../models/Host");
const VM = require("../models/VM");
const EventLog = require("../models/EventLog");
const config = require("../config/systemConfig");
const { getHostsWithCapacity } = require("../services/placement");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

// Store active policy in memory-free way (falls back to systemConfig default)
let activePolicy = config.DEFAULT_POLICY;

// GET /api/hosts - Dashboard view with live used/free capacity
router.get("/", protect, async (req, res) => {
  try {
    const hosts = await getHostsWithCapacity();
    res.json({
      policy: activePolicy,
      osImages: config.OS_IMAGES,
      parameters: {
        physicalHosts: config.PHYSICAL_HOSTS,
        physicalCores: config.HOST_PHYSICAL_CORES,
        ramGB: config.HOST_RAM_GB,
        cpuOvercommit: config.CPU_OVERCOMMIT_RATIO,
        virtualCoresPerHost: Math.floor(config.HOST_PHYSICAL_CORES * config.CPU_OVERCOMMIT_RATIO),
        billingRateVCPU: config.BILLING_RATE_VCPU_HR,
        billingRateRAM: config.BILLING_RATE_RAM_GB_HR
      },
      hosts
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/hosts/policy - Admin switches between Best-Fit and First-Fit
router.patch("/policy", protect, adminOnly, (req, res) => {
  const { policy } = req.body;
  if (!["Best-Fit", "First-Fit"].includes(policy)) {
    return res.status(400).json({ message: "Policy must be Best-Fit or First-Fit" });
  }
  activePolicy = policy;
  res.json({ message: `Placement policy switched to ${activePolicy}`, policy: activePolicy });
});

// POST /api/hosts/consolidate - BONUS: pack running VMs onto fewest hosts & power off empty ones
router.post("/consolidate", protect, adminOnly, async (req, res) => {
  try {
    const hosts = await Host.find().sort({ hostId: 1 });
    const runningVMs = await VM.find({ state: "Running" }).sort({ ramGB: -1, vcpu: -1 });

    // Track simulated packing
    const capacity = hosts.map((h) => ({
      hostId: h.hostId,
      freeVCPU: h.virtualCores,
      freeRAM: h.ramGB,
      used: false
    }));

    const migrations = [];

    for (const vm of runningVMs) {
      const target = capacity.find(
        (c) => c.freeVCPU >= vm.vcpu && c.freeRAM >= vm.ramGB
      );
      if (!target) continue;

      target.freeVCPU -= vm.vcpu;
      target.freeRAM -= vm.ramGB;
      target.used = true;

      if (vm.hostId !== target.hostId) {
        const fromHostId = vm.hostId;
        vm.hostId = target.hostId;
        await vm.save();

        await EventLog.create({
          vmId: vm._id,
          vmName: vm.name,
          tenantId: vm.tenantId,
          action: "MIGRATE",
          fromHostId,
          toHostId: target.hostId
        });

        migrations.push({ vmName: vm.name, from: fromHostId, to: target.hostId });
      }
    }

    // Power off empty hosts, but keep Host-1 active
    let poweredOffCount = 0;
    for (const c of capacity) {
      const shouldStayActive = c.used || c.hostId === "Host-1";
      const newStatus = shouldStayActive ? "active" : "powered_off";
      if (!shouldStayActive) poweredOffCount++;
      await Host.findOneAndUpdate({ hostId: c.hostId }, { status: newStatus });
    }

    const wattsSaved = poweredOffCount * 150; // ~150W estimated per idle physical server
    res.json({
      message: `Consolidation complete. ${migrations.length} VM(s) migrated, ${poweredOffCount} host(s) powered off.`,
      migrations,
      poweredOffHosts: poweredOffCount,
      estimatedEnergySavedWatts: wattsSaved
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Helper export for vmRoutes to read current policy
router.getActivePolicy = () => activePolicy;

// POST /api/hosts/reset - Admin only: clear all VMs & EventLogs and reactivate all hosts
router.post("/reset", protect, adminOnly, async (req, res) => {
  try {
    await VM.deleteMany({});
    await EventLog.deleteMany({});
    await Host.updateMany({}, { status: "active" });

    res.json({
      message: "System reset complete: all VMs and logs cleared, all hosts set to active."
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;