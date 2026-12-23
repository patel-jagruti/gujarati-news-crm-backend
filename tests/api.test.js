
require("dotenv").config();

const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("crypto");

let adminToken;
let salesToken;
let managerToken;

let salesUserId;
let managerUserId;

let adminTestLeadId;
let managerTestLeadId;
let seededRahulLeadCreatedByTest = false;
let seededRahulLeadId = null;

let websiteSourceId;
let newStageId;

// Create a disposable lead for testing
async function createTestLead(name, email, phone, assignedToId = null) {
  return prisma.lead.create({
    data: {
      name,
      email,
      phone,
      company: "Test Company",
      message: "Automated test lead",
      sourceId: websiteSourceId,
      stageId: newStageId,
      assignedToId,
    },
  });
}

// Safely remove a test lead and its dependent records
async function deleteTestLead(leadId) {
  if (!leadId) return;

  await prisma.$transaction(async (tx) => {
    await tx.activity.deleteMany({
      where: { leadId },
    });

    await tx.leadStageHistory.deleteMany({
      where: { leadId },
    });

    await tx.duplicateMatch.deleteMany({
      where: {
        OR: [
          { originalLeadId: leadId },
          { duplicateLeadId: leadId },
        ],
      },
    });

    await tx.lead.deleteMany({
      where: { id: leadId },
    });
  });
}

beforeAll(async () => {
  // Login as ADMIN
  const loginResponse = await request(app)
    .post("/api/auth/login")
    .send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

  expect(loginResponse.statusCode).toBe(200);
  adminToken = loginResponse.body.token;

  // Find roles
  const salesRole = await prisma.role.findUnique({
    where: { name: "SALES" },
  });

  const managerRole = await prisma.role.findUnique({
    where: { name: "MANAGER" },
  });

  expect(salesRole).toBeTruthy();
  expect(managerRole).toBeTruthy();

  // Create temporary SALES user
  const salesUser = await prisma.user.create({
    data: {
      name: "Test Sales User",
      email: `sales-${randomUUID()}@example.com`,
      password: await bcrypt.hash(randomUUID(), 10),
      roleId: salesRole.id,
    },
  });

  salesUserId = salesUser.id;

  // Create temporary MANAGER user
  const managerUser = await prisma.user.create({
    data: {
      name: "Test Manager User",
      email: `manager-${randomUUID()}@example.com`,
      password: await bcrypt.hash(randomUUID(), 10),
      roleId: managerRole.id,
    },
  });

  managerUserId = managerUser.id;

  // Generate tokens for test users
  salesToken = jwt.sign(
    {
      userId: salesUser.id,
      roleId: salesRole.id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  managerToken = jwt.sign(
    {
      userId: managerUser.id,
      roleId: managerRole.id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  // Find required seed data
  const websiteSource = await prisma.leadSource.findUnique({
    where: { name: "WEBSITE" },
  });

  const newStage = await prisma.pipelineStage.findUnique({
    where: { name: "NEW" },
  });

  expect(websiteSource).toBeTruthy();
  expect(newStage).toBeTruthy();

  websiteSourceId = websiteSource.id;
  newStageId = newStage.id;

  // Create disposable leads for delete permission tests
  const adminLead = await createTestLead(
    "Admin Delete Test",
    `admin-delete-${randomUUID()}@example.com`,
    "9000000001"
  );

  adminTestLeadId = adminLead.id;

  const managerLead = await createTestLead(
    "Manager Delete Test",
    `manager-delete-${randomUUID()}@example.com`,
    "9000000002"
  );

  managerTestLeadId = managerLead.id;

  // Ensure baseline lead exists for duplicate detection tests
  const existingRahul = await prisma.lead.findFirst({
    where: {
      OR: [{ email: "rahul@example.com" }, { phone: "9876543210" }],
    },
  });

  if (!existingRahul) {
    const rahulLead = await createTestLead(
      "Rahul Mehta",
      "rahul@example.com",
      "9876543210",
      salesUserId
    );
    seededRahulLeadId = rahulLead.id;
    seededRahulLeadCreatedByTest = true;
  }
});

afterAll(async () => {
  try {
    await deleteTestLead(adminTestLeadId);
    await deleteTestLead(managerTestLeadId);

    if (seededRahulLeadCreatedByTest && seededRahulLeadId) {
      await deleteTestLead(seededRahulLeadId);
    }

    if (salesUserId) {
      await prisma.user.deleteMany({
        where: { id: salesUserId },
      });
    }

    if (managerUserId) {
      await prisma.user.deleteMany({
        where: { id: managerUserId },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

describe("CRM API Tests", () => {
  // 1
  test("GET / should return API health status", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);
  });

  // 2
  test("GET /api/leads should reject unauthenticated requests", async () => {
    const response = await request(app).get("/api/leads");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  // 3
  test("GET /api/leads should reject an invalid token", async () => {
    const response = await request(app)
      .get("/api/leads")
      .set("Authorization", "Bearer invalid-token");

    expect(response.statusCode).toBe(401);
  });

  // 4 - NEW TEST
  test("GET /api/leads should reject an invalid lead status", async () => {
    const response = await request(app)
      .get("/api/leads?status=INVALID")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid lead status");
    expect(response.body.allowedStatuses).toContain("NEW");
  });

  // 5
  test("GET /api/activities/lead/:leadId should reject unauthenticated requests", async () => {
    const response = await request(app).get(
      "/api/activities/lead/cmxonksmi0000a0vthgm01kox"
    );

    expect(response.statusCode).toBe(401);
  });

  // 6
  test("POST /api/activities should reject an invalid token", async () => {
    const response = await request(app)
      .post("/api/activities")
      .set("Authorization", "Bearer invalid-token")
      .send({
        leadId: "cmxonksmi0000a0vthgm01kox",
        type: "CALL",
        description: "Testing invalid token",
      });

    expect(response.statusCode).toBe(401);
  });

  // 7
  test("POST /api/activities should reject an invalid activity type", async () => {
    const response = await request(app)
      .post("/api/activities")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        leadId: "cmxonksmi0000a0vthgm01kox",
        type: "INVALID",
        description: "Testing invalid activity",
      });

    expect(response.statusCode).toBe(400);
  });

  // 8
  test("POST /api/activities should reject an empty description", async () => {
    const response = await request(app)
      .post("/api/activities")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        leadId: "cmxonksmi0000a0vthgm01kox",
        type: "CALL",
        description: "",
      });

    expect(response.statusCode).toBe(400);
  });

  // 9
  test("POST /api/leads should reject a missing lead name", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: "missingname@example.com",
        phone: "9876543211",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(400);
  });

  // 10
  test("POST /api/leads should reject an invalid email", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invalid Email Test",
        email: "invalid-email",
        phone: "9876543212",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(400);
  });

  // 11
  test("POST /api/leads should reject a short phone number", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Short Phone Test",
        email: "shortphone@example.com",
        phone: "123",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(400);
  });

  // 12
  test("POST /api/leads should detect duplicate email", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Duplicate Email Test",
        email: "rahul@example.com",
        phone: "9000000011",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(409);
    expect(response.body.message).toBe("Duplicate lead detected");
  });

  // 13
  test("POST /api/leads should detect duplicate phone", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Duplicate Phone Test",
        email: "different@example.com",
        phone: "9876543210",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(409);
  });

  // 14
  test("POST /api/leads should detect duplicate email regardless of case", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Case Duplicate Test",
        email: "RAHUL@EXAMPLE.COM",
        phone: "9000000012",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(409);
  });

  // 15
  test("POST /api/leads should detect duplicate phone with spaces", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Space Phone Test",
        email: "spacephone@example.com",
        phone: "98765 43210",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(409);
  });

  // 16
  test("POST /api/leads should detect duplicate phone with +91 country code", async () => {
    const response = await request(app)
      .post("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Country Code Test",
        email: "countrycode@example.com",
        phone: "+91 9876543210",
        sourceId: websiteSourceId,
      });

    expect(response.statusCode).toBe(409);
  });

  // 17
  test("PUT /api/leads/:id should reject another lead's email", async () => {
    const response = await request(app)
      .put(`/api/leads/${adminTestLeadId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: "rahul@example.com",
      });

    expect(response.statusCode).toBe(409);
  });

  // 18
  test("PUT /api/leads/:id should update a lead without changing its email or phone", async () => {
    const response = await request(app)
      .put(`/api/leads/${adminTestLeadId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Updated Admin Test Lead",
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

test("PUT /api/leads/:id should create a stage history record", async () => {
  const unique = randomUUID();

  const testLead = await createTestLead(
    "Pipeline History Test",
    `pipeline-${unique}@example.com`,
    `91${Math.floor(1000000000 + Math.random() * 8999999999)}`
  );

  try {
    const contactedStage = await prisma.pipelineStage.findUnique({
      where: { name: "CONTACTED" },
    });

    expect(contactedStage).toBeTruthy();

    const response = await request(app)
      .put(`/api/leads/${testLead.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        stageId: contactedStage.id,
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.lead.status).toBe("CONTACTED");

    const history = await prisma.leadStageHistory.findFirst({
      where: {
        leadId: testLead.id,
        stageId: contactedStage.id,
      },
    });

    expect(history).toBeTruthy();
    expect(history.changedById).toBeTruthy();

    const historyResponse = await request(app)
      .get(`/api/leads/${testLead.id}/history`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(historyResponse.statusCode).toBe(200);
    expect(historyResponse.body.count).toBeGreaterThanOrEqual(1);
  } finally {
    await deleteTestLead(testLead.id);
  }
});

  // 19
  test("DELETE /api/leads/:id should forbid SALES users", async () => {
    const response = await request(app)
      .delete("/api/leads/cmxonksmi0000a0vthgm01kox")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(response.statusCode).toBe(403);
  });

  // 20
  test("DELETE /api/leads/:id should allow ADMIN users", async () => {
    const response = await request(app)
      .delete(`/api/leads/${adminTestLeadId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);

    const deletedLead = await prisma.lead.findUnique({
      where: { id: adminTestLeadId },
    });

    expect(deletedLead).toBeNull();
    adminTestLeadId = null;
  });

  // 21
  test("DELETE /api/leads/:id should allow MANAGER users", async () => {
    const response = await request(app)
      .delete(`/api/leads/${managerTestLeadId}`)
      .set("Authorization", `Bearer ${managerToken}`);

    expect(response.statusCode).toBe(200);

    const deletedLead = await prisma.lead.findUnique({
      where: { id: managerTestLeadId },
    });

    expect(deletedLead).toBeNull();
    managerTestLeadId = null;
  });


test("PUT /api/leads/:id should save a duplicate match record", async () => {
  const unique = randomUUID();

  const originalLead = await createTestLead(
    "Original Duplicate Tracking Test",
    `original-${unique}@example.com`,
    "9000000101"
  );

  const duplicateLead = await createTestLead(
    "Duplicate Tracking Test",
    `duplicate-${unique}@example.com`,
    "9000000102"
  );

  try {
    const response = await request(app)
      .put(`/api/leads/${duplicateLead.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: originalLead.email,
      });

    expect(response.statusCode).toBe(409);
    expect(response.body.duplicateMatch.matchReason).toBe("EMAIL");
    expect(response.body.duplicateMatch.reviewed).toBe(false);

    const savedMatch = await prisma.duplicateMatch.findFirst({
      where: {
        originalLeadId: originalLead.id,
        duplicateLeadId: duplicateLead.id,
      },
    });

    expect(savedMatch).toBeTruthy();
    expect(savedMatch.matchReason).toBe("EMAIL");
    expect(savedMatch.reviewed).toBe(false);
  } finally {
    await deleteTestLead(originalLead.id);
    await deleteTestLead(duplicateLead.id);
  }
});

describe("Duplicate Match Management API Tests", () => {
  let originalLead;
  let duplicateLead;
  let duplicateMatchId;

  beforeAll(async () => {
    const unique = randomUUID();

    originalLead = await createTestLead(
      "Original Management Test",
      `original-management-${unique}@example.com`,
      `91${Math.floor(1000000000 + Math.random() * 8999999999)}`
    );

    duplicateLead = await createTestLead(
      "Duplicate Management Test",
      `duplicate-management-${unique}@example.com`,
      `91${Math.floor(1000000000 + Math.random() * 8999999999)}`
    );

    // Trigger duplicate detection and create a match record
    const response = await request(app)
      .put(`/api/leads/${duplicateLead.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: originalLead.email,
      });

    expect(response.statusCode).toBe(409);

    const savedMatch = await prisma.duplicateMatch.findFirst({
      where: {
        originalLeadId: originalLead.id,
        duplicateLeadId: duplicateLead.id,
      },
    });

    expect(savedMatch).toBeTruthy();

    duplicateMatchId = savedMatch.id;
  });

  afterAll(async () => {
    await deleteTestLead(originalLead?.id);
    await deleteTestLead(duplicateLead?.id);
  });

  test("GET /api/leads/duplicates should list duplicate matches", async () => {
    const response = await request(app)
      .get("/api/leads/duplicates")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.matches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: duplicateMatchId,
        }),
      ])
    );
  });

  test("GET /api/leads/duplicates?reviewed=false should filter unreviewed matches", async () => {
    const response = await request(app)
      .get("/api/leads/duplicates?reviewed=false")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.matches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: duplicateMatchId,
          reviewed: false,
        }),
      ])
    );
  });

  test("GET /api/leads/duplicates/:id should return one duplicate match", async () => {
    const response = await request(app)
      .get(`/api/leads/duplicates/${duplicateMatchId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.match.id).toBe(duplicateMatchId);
    expect(response.body.match.originalLead.name).toBe(
      "Original Management Test"
    );
    expect(response.body.match.duplicateLead.name).toBe(
      "Duplicate Management Test"
    );
  });

  test("GET /api/leads/duplicates/:id should return 404 for missing match", async () => {
    const response = await request(app)
      .get("/api/leads/duplicates/nonexistent-match-id")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(404);
  });

  test("PATCH /api/leads/duplicates/:id/review should forbid SALES users", async () => {
    const response = await request(app)
      .patch(`/api/leads/duplicates/${duplicateMatchId}/review`)
      .set("Authorization", `Bearer ${salesToken}`);

    expect(response.statusCode).toBe(403);
  });

  test("PATCH /api/leads/duplicates/:id/review should allow ADMIN users", async () => {
    const response = await request(app)
      .patch(`/api/leads/duplicates/${duplicateMatchId}/review`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.match.reviewed).toBe(true);
  });

  test("PATCH /api/leads/duplicates/:id/review should handle already reviewed matches", async () => {
    const response = await request(app)
      .patch(`/api/leads/duplicates/${duplicateMatchId}/review`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Duplicate match is already reviewed"
    );
    expect(response.body.match.reviewed).toBe(true);
  });

  test("PATCH /api/leads/duplicates/:id/review should return 404 for missing match", async () => {
    const response = await request(app)
      .patch("/api/leads/duplicates/nonexistent-match-id/review")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(404);
  });

  test("POST /api/leads/duplicates/:id/merge should forbid SALES users", async () => {
    const response = await request(app)
      .post(`/api/leads/duplicates/${duplicateMatchId}/merge`)
      .set("Authorization", `Bearer ${salesToken}`);

    expect(response.statusCode).toBe(403);
  });

  test("POST /api/leads/duplicates/:id/merge should merge duplicate lead for ADMIN", async () => {
    const response = await request(app)
      .post(`/api/leads/duplicates/${duplicateMatchId}/merge`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.match.reviewed).toBe(true);
  });
});

describe("Lookup & RBAC User Management API Tests", () => {
  test("GET /api/leads/sources should list seeded lead sources", async () => {
    const response = await request(app)
      .get("/api/leads/sources")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBeGreaterThanOrEqual(5);
  });

  test("GET /api/leads/stages should list ordered pipeline stages", async () => {
    const response = await request(app)
      .get("/api/leads/stages")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBeGreaterThanOrEqual(6);
  });

  test("GET /api/auth/users should forbid SALES users and allow ADMIN", async () => {
    const forbiddenRes = await request(app)
      .get("/api/auth/users")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(forbiddenRes.statusCode).toBe(403);

    const adminRes = await request(app)
      .get("/api/auth/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.success).toBe(true);
  });

  test("PATCH /api/auth/users/:id/role should forbid SALES and allow ADMIN", async () => {
    const forbiddenRes = await request(app)
      .patch(`/api/auth/users/${salesUserId}/role`)
      .set("Authorization", `Bearer ${salesToken}`)
      .send({ role: "MANAGER" });

    expect(forbiddenRes.statusCode).toBe(403);

    const promoteRes = await request(app)
      .patch(`/api/auth/users/${salesUserId}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "MANAGER" });

    expect(promoteRes.statusCode).toBe(200);
    expect(promoteRes.body.user.role.name).toBe("MANAGER");

    // Restore SALES role
    const restoreRes = await request(app)
      .patch(`/api/auth/users/${salesUserId}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "SALES" });

    expect(restoreRes.statusCode).toBe(200);
  });
});

});
