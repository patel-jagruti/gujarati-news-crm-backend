
const { z } = require("zod");

const registerSchema = z.object({
  name: z.string().min(2, "Name must contain at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const updateUserRoleSchema = z.object({
  role: z.enum(["ADMIN", "MANAGER", "SALES"]),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateUserRoleSchema,
};
