const express = require("express");
const VM = require("../models/VM");
const Host = require("../models/Host");
const EventLog = require("../models/EventLog");
const config = require("../config/systemConfig");
const { findHostForVM, getHostsWithCapacity } = require("../services/placement");
const { protect, adminOnly } = require("../middleware/auth");
const hostRoutes = require("./hostRoutes");

const router = express.Router();

// GET /api/vms - Admin sees all, Tenant sees only their own
router.get("/", protect, async (req, res) => {
  try {
    const query = req.user.role === "admin" ? {} : { tenantId: req.user.tenantId };
    const vms = await VM.find(query).sort({ createdAt: -1 });
    res.json(vms);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/vms - Create & place a new VM
router.post("/", protect, async (req, res) => {
  try {
    const { name, vcpu, ramGB, osImage, tenantId } = req.body;
    const reqVCPU = Number(vcpu);
    const reqRAM = Number(ramGB);

    if (!name || !reqVCPU || !reqRAM || !osImage) {
      return res.status(400).json({ message: "name, vcpu, ramGB, and osImage are required" });
    }
    if (!config.OS_IMAGES.includes(osImage)) {
      return res.status(400).json({ message: `Invalid OS image. Choose from: ${config.OS_IMAGES.join(", ")}` });
    }

    // Tenant isolation: tenant can only create VMs under their own tenantId
    const finalTenantId = req.user.role === "admin" && tenantId
      ? tenantId.toUpperCase().trim()
      : req.user.tenantId;

    const policy = hostRoutes.getActivePolicy();
    const placement = await findHostForVM(reqVCPU, reqRAM, policy);

    if (placement.error) {
      return res.status(400).json({ message: placement.error });
    }

    const vm = await VM.create({
      name: name.trim(),
      tenantId: finalTenantId,
      hostId: placement.host.hostId,
      vcpu: reqVCPU,
      ramGB: reqRAM,
      osImage,
      state: "Running"
    });

    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "CREATE",
      toHostId: vm.hostId
    });

    res.status(201).json({
      message: `VM placed on ${vm.hostId} using ${policy}`,
      vm
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/vms/:id/stop - Frees CPU & RAM, stays on its host
router.post("/:id/stop", protect, async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ message: "VM not found" });

    if (req.user.role !== "admin" && vm.tenantId !== req.user.tenantId) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (vm.state !== "Running") {
      return res.status(400).json({ message: `Cannot stop a VM in '${vm.state}' state` });
    }

    vm.state = "Stopped";
    await vm.save();

    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "STOP",
      fromHostId: vm.hostId
    });

    res.json({ message: "VM stopped and resources freed", vm });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/vms/:id/start - Checks room on host; auto-migrates if full
router.post("/:id/start", protect, async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ message: "VM not found" });

    if (req.user.role !== "admin" && vm.tenantId !== req.user.tenantId) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (vm.state !== "Stopped") {
      return res.status(400).json({ message: `Cannot start a VM in '${vm.state}' state` });
    }

    const hosts = await getHostsWithCapacity();
    const currentHost = hosts.find((h) => h.hostId === vm.hostId);

    // Check if current host is active and has room
    if (currentHost && currentHost.status === "active" && currentHost.freeVCPU >= vm.vcpu && currentHost.freeRAM >= vm.ramGB) {
      vm.state = "Running";
      await vm.save();

      await EventLog.create({
        vmId: vm._id,
        vmName: vm.name,
        tenantId: vm.tenantId,
        action: "START",
        toHostId: vm.hostId
      });

      return res.json({ message: `VM restarted on ${vm.hostId}`, vm });
    }

    // Current host is full or powered off -> attempt automatic migration
    const policy = hostRoutes.getActivePolicy();
    const placement = await findHostForVM(vm.vcpu, vm.ramGB, policy, vm.hostId);
    if (placement.error) {
      return res.status(400).json({ message: `Restart rejected: ${placement.error}` });
    }

    const oldHostId = vm.hostId;
    vm.hostId = placement.host.hostId;
    vm.state = "Running";
    await vm.save();

    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "MIGRATE",
      fromHostId: oldHostId,
      toHostId: vm.hostId
    });
    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "START",
      toHostId: vm.hostId
    });

    res.json({ message: `Host ${oldHostId} was full; auto-migrated & restarted on ${vm.hostId}`, vm });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/vms/:id/terminate
router.post("/:id/terminate", protect, async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ message: "VM not found" });

    if (req.user.role !== "admin" && vm.tenantId !== req.user.tenantId) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (vm.state === "Terminated") {
      return res.status(400).json({ message: "VM is already terminated" });
    }

    vm.state = "Terminated";
    await vm.save();

    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "TERMINATE",
      fromHostId: vm.hostId
    });

    res.json({ message: "VM terminated", vm });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/vms/:id/migrate - Admin live migration
router.post("/:id/migrate", protect, adminOnly, async (req, res) => {
  try {
    const { targetHostId } = req.body;
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ message: "VM not found" });

    if (vm.state !== "Running") {
      return res.status(400).json({ message: "Only Running VMs can be live-migrated" });
    }
    if (vm.hostId === targetHostId) {
      return res.status(400).json({ message: "VM is already on that host" });
    }

    const hosts = await getHostsWithCapacity();
    const targetHost = hosts.find((h) => h.hostId === targetHostId);
    if (!targetHost) {
      return res.status(404).json({ message: "Target host not found" });
    }
    if (targetHost.status !== "active") {
      return res.status(400).json({ message: `Target host ${targetHostId} is powered off` });
    }
    if (targetHost.freeVCPU < vm.vcpu || targetHost.freeRAM < vm.ramGB) {
      return res.status(400).json({
        message: `Target host ${targetHostId} lacks room (free: ${targetHost.freeVCPU} vCPU, ${targetHost.freeRAM} GB RAM)`
      });
    }

    const fromHostId = vm.hostId;
    vm.hostId = targetHostId;
    await vm.save();

    await EventLog.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      action: "MIGRATE",
      fromHostId,
      toHostId: targetHostId
    });

    res.json({ message: `Live migrated ${vm.name} from ${fromHostId} to ${targetHostId}`, vm });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;