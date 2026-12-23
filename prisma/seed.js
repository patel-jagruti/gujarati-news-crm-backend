
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const bcrypt = require("bcrypt");

require("dotenv").config();

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. Create roles
  const roles = ["ADMIN", "MANAGER", "SALES"];

  for (const name of roles) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 2. Create lead sources
  const sources = [
    "WEBSITE",
    "WHATSAPP",
    "PHONE",
    "SOCIAL_MEDIA",
    "REFERRAL",
  ];

  for (const name of sources) {
    await prisma.leadSource.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 3. Create pipeline stages
  const stages = [
    "NEW",
    "CONTACTED",
    "QUALIFIED",
    "PROPOSAL_SENT",
    "WON",
    "LOST",
  ];

  for (let i = 0; i < stages.length; i++) {
    await prisma.pipelineStage.upsert({
      where: { name: stages[i] },
      update: { order: i + 1 },
      create: {
        name: stages[i],
        order: i + 1,
      },
    });
  }

  // 4. Create initial ADMIN user
  const adminName = process.env.ADMIN_NAME;
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env"
    );
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: "ADMIN" },
  });
  const managerRole = await prisma.role.findUnique({
    where: { name: "MANAGER" },
  });
  const salesRole = await prisma.role.findUnique({
    where: { name: "SALES" },
  });

  let adminUser = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: { role: true },
  });

  if (adminUser) {
    if (adminUser.role.name !== "ADMIN") {
      throw new Error(
        "ADMIN_EMAIL already belongs to a non-admin user. Choose another email."
      );
    }

    console.log("ADMIN user already exists. Skipping creation.");
  } else {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    adminUser = await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        password: hashedPassword,
        roleId: adminRole.id,
      },
      include: { role: true },
    });

    console.log("ADMIN user created successfully!");
  }

  // 5. Create sample MANAGER and SALES users (idempotent)
  const demoPassword = process.env.SEED_DEMO_PASSWORD || "DemoPass@123";

  const ensureUser = async ({ name, email, roleId }) => {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return existing;

    return prisma.user.create({
      data: {
        name,
        email,
        password: await bcrypt.hash(demoPassword, 10),
        roleId,
      },
    });
  };

  const managerUser = await ensureUser({
    name: "Kavita Shah",
    email: "manager@gujaratinewscrm.in",
    roleId: managerRole.id,
  });

  const salesUser = await ensureUser({
    name: "Arjun Patel",
    email: "sales@gujaratinewscrm.in",
    roleId: salesRole.id,
  });

  // 6. Create sample Gujarati news portal leads, stage history, activities, and duplicate match
  const sourceRecords = await prisma.leadSource.findMany();
  const stageRecords = await prisma.pipelineStage.findMany();

  const sourceMap = Object.fromEntries(sourceRecords.map((s) => [s.name, s]));
  const stageMap = Object.fromEntries(stageRecords.map((s) => [s.name, s]));

  const sampleLeads = [
    {
      name: "Rahul Mehta",
      email: "rahul@example.com",
      phone: "9876543210",
      company: "Navgujarat Textiles",
      message: "Interested in Ahmedabad front-page print & digital ad package",
      sourceName: "WEBSITE",
      stageHistory: ["NEW", "CONTACTED"],
      assignedToId: salesUser.id,
      activities: [
        {
          type: "CALL",
          description: "Called Rahul to introduce festival ad tariff card.",
          userId: salesUser.id,
        },
      ],
    },
    {
      name: "Priya Desai",
      email: "priya.desai@example.com",
      phone: "9825012345",
      company: "Surat Diamond Mart",
      message: "WhatsApp inquiry for sponsored Surat city bulletin",
      sourceName: "WHATSAPP",
      stageHistory: ["NEW", "CONTACTED", "QUALIFIED"],
      assignedToId: salesUser.id,
      activities: [
        {
          type: "WHATSAPP",
          description: "Shared Gujarati portal media kit and monthly impressions.",
          userId: salesUser.id,
        },
      ],
    },
    {
      name: "Jigneshbhai Patel",
      email: "jignesh@rajkotrealty.example.com",
      phone: "9898045678",
      company: "Rajkot Heights Realty",
      message: "Requested proposal for quarterly Saurashtra edition banners",
      sourceName: "PHONE",
      stageHistory: ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT"],
      assignedToId: managerUser.id,
      activities: [
        {
          type: "EMAIL",
          description: "Sent Q1 banner & video sponsorship proposal.",
          userId: managerUser.id,
        },
      ],
    },
    {
      name: "Neha Joshi",
      email: "neha@vadodarafoods.example.com",
      phone: "9724098765",
      company: "Vadodara Heritage Foods",
      message: "Instagram lead for Navratri special edition promotion",
      sourceName: "SOCIAL_MEDIA",
      stageHistory: ["NEW"],
      assignedToId: salesUser.id,
      activities: [
        {
          type: "NOTE",
          description: "New lead captured from social campaign; schedule intro call.",
          userId: salesUser.id,
        },
      ],
    },
    {
      name: "Kiran Trivedi",
      email: "kiran@ahmedabadedtech.example.com",
      phone: "9909011223",
      company: "Amdavad Learning Hub",
      message: "Referred by existing advertiser for annual portal sponsorship",
      sourceName: "REFERRAL",
      stageHistory: ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "WON"],
      assignedToId: managerUser.id,
      activities: [
        {
          type: "MEETING",
          description: "Signed 12-month regional education sponsorship contract.",
          userId: managerUser.id,
        },
      ],
    },
    {
      name: "Priya D. (Duplicate Inquiry)",
      email: "priya.inquiry@example.com",
      phone: "+91 9825012345",
      company: "Surat Diamond Mart",
      message: "Follow-up form submitted with +91 phone formatting",
      sourceName: "WEBSITE",
      stageHistory: ["NEW"],
      assignedToId: salesUser.id,
      activities: [],
    },
  ];

  const seededLeadsByEmail = {};

  for (const item of sampleLeads) {
    let lead = await prisma.lead.findFirst({
      where: { email: item.email },
    });

    if (!lead) {
      const finalStageName = item.stageHistory[item.stageHistory.length - 1];
      const finalStage = stageMap[finalStageName];

      lead = await prisma.lead.create({
        data: {
          name: item.name,
          email: item.email,
          phone: item.phone,
          company: item.company,
          message: item.message,
          status: finalStageName,
          sourceId: sourceMap[item.sourceName].id,
          stageId: finalStage.id,
          assignedToId: item.assignedToId,
        },
      });

      for (const stageName of item.stageHistory) {
        await prisma.leadStageHistory.create({
          data: {
            leadId: lead.id,
            stageId: stageMap[stageName].id,
            changedById: item.assignedToId || adminUser.id,
          },
        });
      }

      for (const act of item.activities) {
        await prisma.activity.create({
          data: {
            leadId: lead.id,
            type: act.type,
            description: act.description,
            userId: act.userId,
          },
        });
      }
    }

    seededLeadsByEmail[item.email] = lead;
  }

  // 7. Create a sample unreviewed DuplicateMatch record (idempotent)
  const originalPriya = seededLeadsByEmail["priya.desai@example.com"];
  const duplicatePriya = seededLeadsByEmail["priya.inquiry@example.com"];

  if (originalPriya && duplicatePriya) {
    await prisma.duplicateMatch.upsert({
      where: {
        originalLeadId_duplicateLeadId: {
          originalLeadId: originalPriya.id,
          duplicateLeadId: duplicatePriya.id,
        },
      },
      update: {},
      create: {
        originalLeadId: originalPriya.id,
        duplicateLeadId: duplicatePriya.id,
        matchReason: "PHONE",
        reviewed: false,
      },
    });
  }

  console.log("CRM seed data inserted successfully!");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
