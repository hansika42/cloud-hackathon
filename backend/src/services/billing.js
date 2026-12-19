const EventLog = require("../models/EventLog");
const VM = require("../models/VM");
const config = require("../config/systemConfig");

async function calculateVMBill(vm) {
  const logs = await EventLog.find({ vmId: vm._id }).sort({ timestamp: 1 }).lean();

  let totalMs = 0;
  let runningSince = null;

  for (const log of logs) {
    if (log.action === "CREATE" || log.action === "START") {
      if (!runningSince) {
        runningSince = new Date(log.timestamp);
      }
    } else if (log.action === "STOP" || log.action === "TERMINATE") {
      if (runningSince) {
        totalMs += new Date(log.timestamp) - runningSince;
        runningSince = null;
      }
    }
  }

  // Agar VM abhi bhi Running hai to abhi tak ka time jodo
  if (runningSince && vm.state === "Running") {
    totalMs += Date.now() - runningSince;
  }

  const totalHours = totalMs / (1000 * 60 * 60);
  const vcpuCost = totalHours * vm.vcpu * config.BILLING_RATE_VCPU_HR;
  const ramCost = totalHours * vm.ramGB * config.BILLING_RATE_RAM_GB_HR;
  const totalCost = vcpuCost + ramCost;

  return {
    vmId: vm._id,
    vmName: vm.name,
    tenantId: vm.tenantId,
    vcpu: vm.vcpu,
    ramGB: vm.ramGB,
    state: vm.state,
    totalHours: Number(totalHours.toFixed(4)),
    vcpuCost: Number(vcpuCost.toFixed(2)),
    ramCost: Number(ramCost.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2))
  };
}

async function calculateTenantBills(tenantId = null) {
  const query = tenantId ? { tenantId } : {};
  const vms = await VM.find(query).lean();

  const vmBills = [];
  for (const vm of vms) {
    vmBills.push(await calculateVMBill(vm));
  }

  const grandTotal = vmBills.reduce((sum, b) => sum + b.totalCost, 0);
  return {
    rates: {
      perVCPUHour: config.BILLING_RATE_VCPU_HR,
      perRAMGBHour: config.BILLING_RATE_RAM_GB_HR
    },
    vmBills,
    grandTotal: Number(grandTotal.toFixed(2))
  };
}

module.exports = { calculateVMBill, calculateTenantBills };