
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

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: { role: true },
  });

  if (existingAdmin) {
    if (existingAdmin.role.name !== "ADMIN") {
      throw new Error(
        "ADMIN_EMAIL already belongs to a non-admin user. Choose another email."
      );
    }

    console.log("ADMIN user already exists. Skipping creation.");
  } else {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        password: hashedPassword,
        roleId: adminRole.id,
      },
    });

    console.log("ADMIN user created successfully!");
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
