const Host = require("../models/Host");
const VM = require("../models/VM");
const config = require("../config/systemConfig");

// Har host ka live used aur free resource calculate karo
async function getHostsWithCapacity() {
  const hosts = await Host.find().sort({ hostId: 1 }).lean();
  const runningVMs = await VM.find({ state: "Running" }).lean();

  return hosts.map((host) => {
    const vmsOnHost = runningVMs.filter((vm) => vm.hostId === host.hostId);
    const usedVCPU = vmsOnHost.reduce((sum, vm) => sum + vm.vcpu, 0);
    const usedRAM = vmsOnHost.reduce((sum, vm) => sum + vm.ramGB, 0);

    return {
      ...host,
      usedVCPU,
      usedRAM,
      freeVCPU: host.virtualCores - usedVCPU,
      freeRAM: host.ramGB - usedRAM,
      runningVMCount: vmsOnHost.length
    };
  });
}

// Active policy ke hisaab se host choose karo
async function findHostForVM(reqVCPU, reqRAM, policy = config.DEFAULT_POLICY, excludeHostId = null) {
  const hosts = await getHostsWithCapacity();

  const activeHosts = hosts.filter(
    (h) => h.status === "active" && h.hostId !== excludeHostId
  );

  const fittingHosts = activeHosts.filter(
    (h) => h.freeVCPU >= reqVCPU && h.freeRAM >= reqRAM
  );

  if (fittingHosts.length === 0) {
    const hasRam = activeHosts.some((h) => h.freeRAM >= reqRAM);
    const hasCpu = activeHosts.some((h) => h.freeVCPU >= reqVCPU);

    if (!hasRam && !hasCpu) {
      return { error: `No host has ${reqVCPU} free vCPU and ${reqRAM} GB free RAM` };
    }
    if (!hasRam) {
      return { error: `No host has ${reqRAM} GB free RAM` };
    }
    return { error: `No host has ${reqVCPU} free vCPU` };
  }

  if (policy === "First-Fit") {
    return { host: fittingHosts[0] };
  }

  // Default: Best-Fit (sabse kam bachi hui RAM wala host choose karo)
  fittingHosts.sort((a, b) => {
    const ramDiff = (a.freeRAM - reqRAM) - (b.freeRAM - reqRAM);
    if (ramDiff !== 0) return ramDiff;
    return (a.freeVCPU - reqVCPU) - (b.freeVCPU - reqVCPU);
  });

  return { host: fittingHosts[0] };
}

module.exports = { getHostsWithCapacity, findHostForVM };