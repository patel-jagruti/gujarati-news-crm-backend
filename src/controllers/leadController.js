
const prisma = require("../config/db");

// ==========================================
// HELPER FUNCTIONS: DUPLICATE DETECTION
// ==========================================

const normalizeEmail = (email) => {
  if (!email) return null;
  return email.trim().toLowerCase();
};

const normalizePhone = (phone) => {
  if (!phone) return null;

  let digits = phone.replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }

  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits;
};

// Find duplicate lead
const findDuplicateLead = async (email, phone, excludeId = null) => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);

  const existingLeads = await prisma.lead.findMany({
    where: excludeId ? { id: { not: excludeId } } : {},
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  });

  return existingLeads.find((lead) => {
    const emailMatches =
      normalizedEmail &&
      normalizeEmail(lead.email) === normalizedEmail;

    const phoneMatches =
      normalizedPhone &&
      normalizePhone(lead.phone) === normalizedPhone;

    return emailMatches || phoneMatches;
  }) || null;
};

// Determine why two leads match
const getMatchReason = (email, phone, duplicateLead) => {
  const emailMatches =
    normalizeEmail(email) &&
    normalizeEmail(email) === normalizeEmail(duplicateLead.email);

  const phoneMatches =
    normalizePhone(phone) &&
    normalizePhone(phone) === normalizePhone(duplicateLead.phone);

  if (emailMatches && phoneMatches) {
    return "EMAIL_AND_PHONE";
  }

  if (emailMatches) {
    return "EMAIL";
  }

  return "PHONE";
};

// Save duplicate match without creating repeated records
const saveDuplicateMatch = async (
  originalLeadId,
  duplicateLeadId,
  matchReason
) => {
  const existingMatch = await prisma.duplicateMatch.findFirst({
    where: {
      originalLeadId,
      duplicateLeadId,
    },
  });

  if (existingMatch) {
    return existingMatch;
  }

  return prisma.duplicateMatch.create({
    data: {
      originalLeadId,
      duplicateLeadId,
      matchReason,
      reviewed: false,
    },
  });
};

// ==========================================
// 1. CREATE A NEW LEAD
// ==========================================

const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL_SENT",
  "WON",
  "LOST",
];

const createLead = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      company,
      message,
      sourceId,
      assignedToId,
      allowDuplicate = false,
    } = req.body;

    const duplicateLead = await findDuplicateLead(email, phone);

    if (duplicateLead && !allowDuplicate) {
      const matchReason = getMatchReason(email, phone, duplicateLead);

      return res.status(409).json({
        success: false,
        message: "Duplicate lead detected",
        matchReason,
        duplicate: {
          id: duplicateLead.id,
          name: duplicateLead.name,
          email: duplicateLead.email,
          phone: duplicateLead.phone,
        },
      });
    }

    const source = await prisma.leadSource.findUnique({
      where: { id: sourceId },
    });

    if (!source) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead source",
      });
    }

    if (assignedToId) {
      const assignedUser = await prisma.user.findUnique({
        where: { id: assignedToId },
      });

      if (!assignedUser) {
        return res.status(400).json({
          success: false,
          message: "Assigned user not found",
        });
      }
    }

    const defaultStage = await prisma.pipelineStage.findUnique({
      where: { name: "NEW" },
    });

    if (!defaultStage) {
      return res.status(500).json({
        success: false,
        message: "Default pipeline stage is not configured",
      });
    }

    const lead = await prisma.$transaction(async (tx) => {
      const newLead = await tx.lead.create({
        data: {
          name,
          email: normalizeEmail(email),
          phone: phone.trim(),
          company,
          message,
          sourceId,
          stageId: defaultStage.id,
          assignedToId: assignedToId || null,
        },
        include: {
          source: true,
          stage: true,
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      await tx.leadStageHistory.create({
        data: {
          leadId: newLead.id,
          stageId: defaultStage.id,
          changedById: req.user.userId,
        },
      });

      if (duplicateLead && allowDuplicate) {
        const matchReason = getMatchReason(email, phone, duplicateLead);
        await tx.duplicateMatch.create({
          data: {
            originalLeadId: duplicateLead.id,
            duplicateLeadId: newLead.id,
            matchReason,
            reviewed: false,
          },
        });
      }

      return newLead;
    });

    return res.status(201).json({
      success: true,
      message: "Lead created successfully",
      lead,
    });
  } catch (error) {
    console.error("Create lead error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create lead",
    });
  }
};

// ==========================================
// 2. GET ALL LEADS
// ==========================================

const getAllLeads = async (req, res) => {
  try {
    const {
      search,
      stageId,
      sourceId,
      assignedToId,
      status,
      page = 1,
      limit = 10,
    } = req.query;

    const allowedStatuses = [
      "NEW",
      "CONTACTED",
      "QUALIFIED",
      "PROPOSAL_SENT",
      "WON",
      "LOST",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead status",
        allowedStatuses,
      });
    }

    const currentPage = Math.max(1, parseInt(page, 10) || 1);

    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (currentPage - 1) * pageSize;

    const where = {
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { company: { contains: search, mode: "insensitive" } },
        ],
      }),
      ...(stageId && { stageId }),
      ...(sourceId && { sourceId }),
      ...(assignedToId && { assignedToId }),
      ...(status && { status }),
    };

    const [leads, totalLeads] = await prisma.$transaction([
      prisma.lead.findMany({
        where,
        include: {
          source: true,
          stage: true,
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: pageSize,
      }),
      prisma.lead.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      count: leads.length,
      pagination: {
        totalLeads,
        currentPage,
        totalPages: Math.ceil(totalLeads / pageSize),
        pageSize,
      },
      leads,
    });
  } catch (error) {
    console.error("Get leads error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch leads",
    });
  }
};

// ==========================================
// 3. GET SINGLE LEAD BY ID
// ==========================================

const getLeadById = async (req, res) => {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        source: true,
        stage: true,
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        activities: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        history: {
          include: {
            stage: true,
            changedBy: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            changedAt: "desc",
          },
        },
      },
    });

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    return res.status(200).json({
      success: true,
      lead,
    });
  } catch (error) {
    console.error("Get lead error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch lead",
    });
  }
};

// ==========================================
// 4. UPDATE LEAD
// ==========================================

const updateLead = async (req, res) => {
  try {
    const { id } = req.params;

    const existingLead = await prisma.lead.findUnique({
      where: { id },
    });

    if (!existingLead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const {
      name,
      email,
      phone,
      company,
      message,
      sourceId,
      assignedToId,
      stageId,
      status,
    } = req.body;

    // Check duplicate email or phone
    if (email !== undefined || phone !== undefined) {
      const effectiveEmail =
        email !== undefined ? email : existingLead.email;

      const effectivePhone =
        phone !== undefined ? phone : existingLead.phone;

      const duplicateLead = await findDuplicateLead(
        effectiveEmail,
        effectivePhone,
        id
      );

      if (duplicateLead) {
        const matchReason = getMatchReason(
          effectiveEmail,
          effectivePhone,
          duplicateLead
        );

        // Save duplicate match in the database
        await saveDuplicateMatch(
          duplicateLead.id,
          existingLead.id,
          matchReason
        );

        return res.status(409).json({
          success: false,
          message: "Another lead already uses this email or phone",
          duplicate: {
            id: duplicateLead.id,
            name: duplicateLead.name,
            email: duplicateLead.email,
            phone: duplicateLead.phone,
          },
          duplicateMatch: {
            originalLeadId: duplicateLead.id,
            duplicateLeadId: existingLead.id,
            matchReason,
            reviewed: false,
          },
        });
      }
    }

    // Validate source
    if (sourceId) {
      const source = await prisma.leadSource.findUnique({
        where: { id: sourceId },
      });

      if (!source) {
        return res.status(400).json({
          success: false,
          message: "Invalid lead source",
        });
      }
    }

    // Validate assigned user
    if (assignedToId) {
      const user = await prisma.user.findUnique({
        where: { id: assignedToId },
      });

      if (!user) {
        return res.status(400).json({
          success: false,
          message: "Assigned user not found",
        });
      }
    }

    // Validate pipeline stage / sync status
    let resolvedStageId = stageId;
    let resolvedStatus;

    if (stageId !== undefined) {
      const stage = await prisma.pipelineStage.findUnique({
        where: { id: stageId },
      });

      if (!stage) {
        return res.status(400).json({
          success: false,
          message: "Invalid pipeline stage",
        });
      }

      if (LEAD_STATUSES.includes(stage.name)) {
        resolvedStatus = stage.name;
      }
    } else if (status !== undefined) {
      const matchingStage = await prisma.pipelineStage.findUnique({
        where: { name: status },
      });

      if (!matchingStage) {
        return res.status(400).json({
          success: false,
          message: "Invalid pipeline status",
        });
      }

      resolvedStageId = matchingStage.id;
      resolvedStatus = status;
    }

    const stageChanged =
      resolvedStageId !== undefined &&
      resolvedStageId !== existingLead.stageId;

    const updatedLead = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({
        where: { id },
        data: {
          ...(name !== undefined && { name }),
          ...(email !== undefined && {
            email: normalizeEmail(email),
          }),
          ...(phone !== undefined && {
            phone: phone.trim(),
          }),
          ...(company !== undefined && { company }),
          ...(message !== undefined && { message }),
          ...(sourceId !== undefined && { sourceId }),
          ...(assignedToId !== undefined && {
            assignedToId: assignedToId || null,
          }),
          ...(stageChanged && { stageId: resolvedStageId }),
          ...(resolvedStatus !== undefined && { status: resolvedStatus }),
        },
        include: {
          source: true,
          stage: true,
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      if (stageChanged) {
        await tx.leadStageHistory.create({
          data: {
            leadId: id,
            stageId: resolvedStageId,
            changedById: req.user.userId,
          },
        });
      }

      return lead;
    });

    return res.status(200).json({
      success: true,
      message: stageChanged
        ? "Lead updated and pipeline stage changed successfully"
        : "Lead updated successfully",
      lead: updatedLead,
    });
  } catch (error) {
    console.error("Update lead error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update lead",
    });
  }
};

// ==========================================
// 5. DELETE LEAD
// ==========================================

const deleteLead = async (req, res) => {
  try {
    const { id } = req.params;

    const existingLead = await prisma.lead.findUnique({
      where: { id },
    });

    if (!existingLead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.activity.deleteMany({
        where: { leadId: id },
      });

      await tx.leadStageHistory.deleteMany({
        where: { leadId: id },
      });

      await tx.duplicateMatch.deleteMany({
        where: {
          OR: [
            { originalLeadId: id },
            { duplicateLeadId: id },
          ],
        },
      });

      await tx.lead.delete({
        where: { id },
      });
    });

    return res.status(200).json({
      success: true,
      message: "Lead deleted successfully",
    });
  } catch (error) {
    console.error("Delete lead error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete lead",
    });
  }
};


// ==========================================
// 6. GET ALL DUPLICATE MATCHES
// ==========================================

const getAllDuplicateMatches = async (req, res) => {
  try {
    const { reviewed, page = 1, limit = 10 } = req.query;

    // Validate reviewed filter
    if (
      reviewed !== undefined &&
      reviewed !== "true" &&
      reviewed !== "false"
    ) {
      return res.status(400).json({
        success: false,
        message: "Reviewed must be true or false",
      });
    }

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const where = {};

    if (reviewed !== undefined) {
      where.reviewed = reviewed === "true";
    }

    const [matches, totalMatches] = await prisma.$transaction([
      prisma.duplicateMatch.findMany({
        where,
        include: {
          originalLead: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          duplicateLead: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),

      prisma.duplicateMatch.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      count: matches.length,
      pagination: {
        totalMatches,
        currentPage,
        totalPages: Math.ceil(totalMatches / pageSize),
        pageSize,
      },
      matches,
    });
  } catch (error) {
    console.error("Get duplicate matches error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch duplicate matches",
    });
  }
};

// ==========================================
// 7. GET SINGLE DUPLICATE MATCH
// ==========================================

const getDuplicateMatchById = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await prisma.duplicateMatch.findUnique({
      where: { id },
      include: {
        originalLead: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            company: true,
          },
        },
        duplicateLead: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            company: true,
          },
        },
      },
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Duplicate match not found",
      });
    }

    return res.status(200).json({
      success: true,
      match,
    });
  } catch (error) {
    console.error("Get duplicate match error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch duplicate match",
    });
  }
};

// ==========================================
// 8. MARK DUPLICATE MATCH AS REVIEWED
// ==========================================

const markDuplicateMatchReviewed = async (req, res) => {
  try {
    const { id } = req.params;

    const existingMatch = await prisma.duplicateMatch.findUnique({
      where: { id },
    });

    if (!existingMatch) {
      return res.status(404).json({
        success: false,
        message: "Duplicate match not found",
      });
    }

    if (existingMatch.reviewed) {
      return res.status(200).json({
        success: true,
        message: "Duplicate match is already reviewed",
        match: existingMatch,
      });
    }

    const updatedMatch = await prisma.duplicateMatch.update({
      where: { id },
      data: {
        reviewed: true,
      },
      include: {
        originalLead: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        duplicateLead: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Duplicate match marked as reviewed",
      match: updatedMatch,
    });
  } catch (error) {
    console.error("Review duplicate match error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to review duplicate match",
    });
  }
};

// ==========================================
// 9. MERGE DUPLICATE LEAD INTO ORIGINAL
// ==========================================

const mergeDuplicateMatch = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await prisma.duplicateMatch.findUnique({
      where: { id },
      include: {
        originalLead: true,
        duplicateLead: true,
      },
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Duplicate match not found",
      });
    }

    const lostStage = await prisma.pipelineStage.findUnique({
      where: { name: "LOST" },
    });

    const result = await prisma.$transaction(async (tx) => {
      // Transfer activities from duplicateLead to originalLead
      await tx.activity.updateMany({
        where: { leadId: match.duplicateLeadId },
        data: { leadId: match.originalLeadId },
      });

      // Fill missing optional fields on originalLead
      const mergedOriginal = await tx.lead.update({
        where: { id: match.originalLeadId },
        data: {
          email: match.originalLead.email || match.duplicateLead.email,
          company: match.originalLead.company || match.duplicateLead.company,
          message: match.originalLead.message || match.duplicateLead.message,
        },
      });

      // Mark duplicateLead as LOST if stage exists, and record history
      if (lostStage && match.duplicateLead.stageId !== lostStage.id) {
        await tx.lead.update({
          where: { id: match.duplicateLeadId },
          data: {
            stageId: lostStage.id,
            status: "LOST",
          },
        });

        await tx.leadStageHistory.create({
          data: {
            leadId: match.duplicateLeadId,
            stageId: lostStage.id,
            changedById: req.user.userId,
          },
        });
      }

      const reviewedMatch = await tx.duplicateMatch.update({
        where: { id },
        data: { reviewed: true },
      });

      return { mergedOriginal, reviewedMatch };
    });

    return res.status(200).json({
      success: true,
      message: "Duplicate lead merged into original lead successfully",
      originalLead: result.mergedOriginal,
      match: result.reviewedMatch,
    });
  } catch (error) {
    console.error("Merge duplicate match error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to merge duplicate match",
    });
  }
};

// ==========================================
// 10. LEAD STAGE HISTORY & LOOKUP ENDPOINTS
// ==========================================

const getLeadHistory = async (req, res) => {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const history = await prisma.leadStageHistory.findMany({
      where: { leadId: id },
      include: {
        stage: true,
        changedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { changedAt: "desc" },
    });

    return res.status(200).json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    console.error("Get lead history error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch lead stage history",
    });
  }
};

const getLeadSources = async (req, res) => {
  try {
    const sources = await prisma.leadSource.findMany({
      orderBy: { name: "asc" },
    });

    return res.status(200).json({
      success: true,
      count: sources.length,
      sources,
    });
  } catch (error) {
    console.error("Get lead sources error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch lead sources",
    });
  }
};

const getPipelineStages = async (req, res) => {
  try {
    const stages = await prisma.pipelineStage.findMany({
      orderBy: { order: "asc" },
    });

    return res.status(200).json({
      success: true,
      count: stages.length,
      stages,
    });
  } catch (error) {
    console.error("Get pipeline stages error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch pipeline stages",
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================


module.exports = {
  createLead,
  getAllLeads,
  getLeadById,
  updateLead,
  deleteLead,
  getAllDuplicateMatches,
  getDuplicateMatchById,
  markDuplicateMatchReviewed,
  mergeDuplicateMatch,
  getLeadHistory,
  getLeadSources,
  getPipelineStages,
};
