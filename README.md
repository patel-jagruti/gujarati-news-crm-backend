# Gujarati News CRM Backend

A backend CRM system for a regional Gujarati news portal to capture leads from multiple sources, detect duplicate leads, manage sales pipeline stages, and track user activities.

## Features

- JWT-based user authentication.
- Role-based access control (ADMIN, MANAGER, SALES).
- Lead creation, retrieval, updating, and deletion.
- Duplicate lead detection using normalized email and phone numbers.
- Duplicate match management and review.
- Sales pipeline management with stage history.
- Activity tracking (CALL, EMAIL, MEETING, WHATSAPP, NOTE).
- Request validation using Zod.
- PostgreSQL database with Prisma ORM.
- Automated API tests using Jest and Supertest.

## Technology Stack

- Node.js
- Express.js
- PostgreSQL
- Prisma ORM
- JWT
- bcrypt
- Zod
- Jest
- Supertest

## Project Structure

```text
CRM/
├── prisma/
│   ├── migrations/
│   ├── schema.prisma
│   └── seed.js
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── validators/
│   ├── app.js
│   └── server.js
├── tests/
│   └── api.test.js
├── .env
├── .gitignore
├── package.json
└── README.md
```

## Installation

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd CRM
```

Install dependencies:

```bash
npm install
```

## Environment Configuration

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/gujarati_news_crm"
JWT_SECRET="YOUR_LONG_RANDOM_SECRET"
ADMIN_NAME="CRM Administrator"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="YOUR_ADMIN_PASSWORD"
```

Replace the example values with your local configuration. Never commit `.env` or share credentials.

## Database Setup

Run migrations:

```bash
npx prisma migrate deploy
```

Generate Prisma Client:

```bash
npx prisma generate
```

Insert initial seed data:

```bash
npx prisma db seed
```

## Run the Backend

Development:

```bash
npm run dev
```

The API runs at:

```text
http://localhost:5000
```

Health check:

```text
GET /
```

## Main API Routes

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/profile` | Get profile |
| GET | `/api/auth/admin-check` | Admin authorization check |
| POST | `/api/leads` | Create lead |
| GET | `/api/leads` | List leads |
| GET | `/api/leads/:id` | Get lead |
| PUT | `/api/leads/:id` | Update lead |
| DELETE | `/api/leads/:id` | Delete lead |
| GET | `/api/leads/duplicates` | List duplicate matches |
| GET | `/api/leads/duplicates/:id` | Get duplicate match |
| PATCH | `/api/leads/duplicates/:id/review` | Review duplicate match |
| POST | `/api/activities` | Create activity |
| GET | `/api/activities/lead/:leadId` | Get lead activities |

Protected endpoints require a JWT Bearer token.

## Pipeline Stages

1. NEW
2. CONTACTED
3. QUALIFIED
4. PROPOSAL_SENT
5. WON
6. LOST

Stage changes are recorded in the `LeadStageHistory` table.

## Duplicate Detection

The system checks lead email and phone numbers for duplicates.

- Email comparison ignores letter case and surrounding spaces.
- Phone comparison removes formatting characters.
- Indian country code `91` and a leading zero are normalized for matching.

## User Roles

- ADMIN
- MANAGER
- SALES

Access to protected operations is controlled by role-based authorization.

## Automated Tests

Run:

```bash
npm test
```

The current verified test result is **31 passing tests**.

## Database ER Diagram

See the `docs/crm_erd.png` file for the Entity Relationship Diagram.

## Project Deliverables

- Database schema and migrations
- Authenticated REST API
- Duplicate-lead detection
- Pipeline stage history
- Role-based access control
- Seed data
- Automated API tests
- Entity Relationship Diagram
