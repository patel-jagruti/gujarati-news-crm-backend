
const express = require("express");
const router = express.Router();

const { authenticate } = require("../middleware/authMiddleware");

const {
  createActivity,
  getLeadActivities,
} = require("../controllers/activityController");

const {
  createActivitySchema,
} = require("../validators/activityValidator");

// Validation middleware
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  req.body = result.data;
  next();
};

// Routes
router.post("/", authenticate, validate(createActivitySchema), createActivity);
router.get("/lead/:leadId", authenticate, getLeadActivities);

module.exports = router;
