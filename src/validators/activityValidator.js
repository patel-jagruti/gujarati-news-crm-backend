const { z } = require("zod");

const createActivitySchema = z.object({
  leadId: z.string().min(1, "Lead ID is required"),
  type: z.enum([
    "CALL",
    "EMAIL",
    "MEETING",
    "WHATSAPP",
    "NOTE",
  ]),
  description: z.string().min(1, "Description is required"),
});

module.exports = {
  createActivitySchema,
};