const { authenticate, authorize } = require("../middleware/authMiddleware");
const express = require("express");
const router = express.Router();

const {
  register,
  login,
  listUsers,
  updateUserRole,
} = require("../controllers/authController");
const {
  registerSchema,
  loginSchema,
  updateUserRoleSchema,
} = require("../validators/authValidator");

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

// Authentication endpoints
router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);

// Protected route - any authenticated user
router.get("/profile", authenticate, async (req, res) => {
  try {
    const prisma = require("../config/db");

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch profile",
    });
  }
});

// Admin-only example route
router.get("/admin-check", authenticate, authorize("ADMIN"), (req, res) => {
  res.json({
    success: true,
    message: "Welcome Admin! Access granted.",
  });
});

// User & Role Management
router.get("/users", authenticate, authorize("ADMIN", "MANAGER"), listUsers);
router.patch(
  "/users/:id/role",
  authenticate,
  authorize("ADMIN"),
  validate(updateUserRoleSchema),
  updateUserRole
);

module.exports = router;
