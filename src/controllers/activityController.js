
const prisma = require("../config/db");

// Create a new activity for a lead
const createActivity = async (req, res) => {
  try {
    const { leadId, type, description } = req.body;

    // Check whether lead exists
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

   
   

    // Save activity
    const activity = await prisma.activity.create({
      data: {
        leadId,
        type,
        description,
        userId: req.user.userId,
      },
      include: {
        lead: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Activity created successfully",
      activity,
    });

  } catch (error) {
    console.error("Create activity error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create activity",
    });
  }
};

// Get all activities for a lead
const getLeadActivities = async (req, res) => {
  try {
    const { leadId } = req.params;

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const activities = await prisma.activity.findMany({
      where: { leadId },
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
    });

    return res.status(200).json({
      success: true,
      count: activities.length,
      activities,
    });

  } catch (error) {
    console.error("Get activities error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch activities",
    });
  }
};

module.exports = {
  createActivity,
  getLeadActivities,
};
