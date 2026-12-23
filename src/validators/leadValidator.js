
const { z } = require("zod");

const createLeadSchema = z.object({
  name: z
    .string()
    .min(2, "Lead name must contain at least 2 characters"),

  email: z
    .string()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),

  phone: z
    .string()
    .min(10, "Phone number must contain at least 10 characters"),

  company: z.string().optional(),

  message: z.string().optional(),

  sourceId: z
    .string()
    .min(1, "Lead source is required"),

  assignedToId: z
    .string()
    .optional()
    .nullable(),

  allowDuplicate: z.boolean().optional(),
});


const updateLeadSchema = z.object({
  name: z.string().min(2, "Lead name must contain at least 2 characters").optional(),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  phone: z.string().min(10, "Phone number must contain at least 10 characters").optional(),
  company: z.string().optional(),
  message: z.string().optional(),
  sourceId: z.string().min(1, "Lead source is required").optional(),
  assignedToId: z.string().optional().nullable(),
  stageId: z.string().min(1, "Pipeline stage is required").optional(),
  status: z
    .enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "WON", "LOST"])
    .optional(),
});


module.exports = { createLeadSchema, updateLeadSchema };
