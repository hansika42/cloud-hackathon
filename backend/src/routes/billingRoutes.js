const express = require("express");
const EventLog = require("../models/EventLog");
const { calculateTenantBills } = require("../services/billing");
const { protect } = require("../middleware/auth");

const router = express.Router();

// GET /api/billing - Tenant sees own bill, Admin sees all
router.get("/", protect, async (req, res) => {
  try {
    const tenantId = req.user.role === "admin" ? null : req.user.tenantId;
    const bills = await calculateTenantBills(tenantId);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/billing/events - Event log history (for migrations, billing proof)
router.get("/events", protect, async (req, res) => {
  try {
    const query = req.user.role === "admin" ? {} : { tenantId: req.user.tenantId };
    const events = await EventLog.find(query).sort({ timestamp: -1 }).limit(100);
    res.json(events);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;