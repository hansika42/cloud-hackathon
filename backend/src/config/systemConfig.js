module.exports = {
  ROLL_NO: process.env.ROLL_NO || "YOUR_ROLL_NO",
  PROBLEM: 1,
  PHYSICAL_HOSTS: 4,
  HOST_PHYSICAL_CORES: 16,
  HOST_RAM_GB: 32,
  CPU_OVERCOMMIT_RATIO: 1.5, // 24 vCPU per host
  DEFAULT_POLICY: "Best-Fit", // Switchable to "First-Fit"
  BILLING_RATE_VCPU_HR: 3, // ₹3 per vCPU-hour
  BILLING_RATE_RAM_GB_HR: 0.50, // ₹0.50 per GB-hour
  OS_IMAGES: [
    "Ubuntu 22.04 LTS",
    "Debian 12",
    "Alpine Linux",
    "Windows Server 2022 Core"
  ]
};