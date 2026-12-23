
const express = require("express");
const cors = require("cors");

const app = express();
const authRoutes = require("./routes/authRoutes");
const leadRoutes = require("./routes/leadRoutes");
const activityRoutes = require("./routes/activityRoutes");
const { tokens, renderDocsHtml } = require("./theme/themeRenderer");

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/activities", activityRoutes);

// Design tokens & dark-mode API explorer UI
app.get("/api/theme/tokens", (req, res) => {
  res.status(200).json({
    success: true,
    tokens,
  });
});

app.get(["/ui", "/docs"], (req, res) => {
  res.status(200).type("html").send(renderDocsHtml());
});

// Health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Gujarati News CRM API is running!",
  });
});

module.exports = app;
