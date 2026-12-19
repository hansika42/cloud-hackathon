const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

require("dotenv").config();
// ... rest of your server.js code
// require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./src/config/db");
const config = require("./src/config/systemConfig");

const app = express();

app.use(cors());
app.use(express.json());

// Mandatory hackathon /health endpoint
app.get("/health", (req, res) => {
  res.json({
    roll_no: config.ROLL_NO,
    problem: config.PROBLEM,
    commit: (process.env.RENDER_GIT_COMMIT || process.env.COMMIT_SHA || "dev").slice(0, 7)
  });
});

app.get("/", (req, res) => {
  res.send("NimbusLab API is running");
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});