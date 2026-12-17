
const express = require("express");
const router = express.Router();

const {
  authenticate,
  authorize,
} = require("../middleware/authMiddleware");

const {
  createLead,
  getAllLeads,
  getLeadById,
  updateLead,
  deleteLead,
  getAllDuplicateMatches,
  getDuplicateMatchById,
  markDuplicateMatchReviewed,
} = require("../controllers/leadController");

const {
  createLeadSchema,
  updateLeadSchema,
} = require("../validators/leadValidator");

// ==========================================
// VALIDATION MIDDLEWARE
// ==========================================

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

// ==========================================
// DUPLICATE MATCH ROUTES
// ==========================================

// Get all duplicate matches
router.get(
  "/duplicates",
  authenticate,
  getAllDuplicateMatches
);

// Get one duplicate match
router.get(
  "/duplicates/:id",
  authenticate,
  getDuplicateMatchById
);

// Mark duplicate match as reviewed
router.patch(
  "/duplicates/:id/review",
  authenticate,
  authorize("ADMIN", "MANAGER"),
  markDuplicateMatchReviewed
);

// ==========================================
// LEAD ROUTES
// ==========================================

// Create lead
router.post(
  "/",
  authenticate,
  validate(createLeadSchema),
  createLead
);

// Get all leads
router.get("/", authenticate, getAllLeads);

// Get single lead
router.get("/:id", authenticate, getLeadById);

// Update lead
router.put(
  "/:id",
  authenticate,
  validate(updateLeadSchema),
  updateLead
);

// Delete lead (ADMIN and MANAGER only)
router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN", "MANAGER"),
  deleteLead
);

module.exports = router;
