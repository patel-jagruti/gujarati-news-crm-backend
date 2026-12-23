# Gujarati News CRM Backend

A backend CRM system for a regional Gujarati news portal to capture leads from multiple sources, detect duplicate leads, manage sales pipeline stages, and track user activities.

## Features

- JWT-based user authentication.
- Role-based access control (ADMIN, MANAGER, SALES) with user role management.
- Lead creation, retrieval, updating, and deletion.
- Duplicate lead detection using normalized email and phone numbers.
- Duplicate match management, review, and merge workflow.
- Sales pipeline management with stage history and synchronized lead status.
- Activity tracking (CALL, EMAIL, MEETING, WHATSAPP, NOTE).
- Request validation using Zod.
- PostgreSQL database with Prisma ORM.
- Dark-mode default UI & JSON design tokens (`/ui`, `/api/theme/tokens`).
- Automated API & theme tests using Jest and Supertest.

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
│   ├── theme/
│   │   ├── tokens.json
│   │   └── themeRenderer.js
│   ├── validators/
│   ├── app.js
│   └── server.js
├── tests/
│   ├── api.test.js
│   └── theme.test.js
├── .env
├── .gitignore
├── package.json
└── README.md
```

## Installation

Clone the repository:

```bash
git clone https://github.com/patel-jagruti/gujarati-news-crm-backend.git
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
| GET | `/api/auth/users` | List users (ADMIN, MANAGER) |
| PATCH | `/api/auth/users/:id/role` | Update user role (ADMIN) |
| GET | `/api/leads/sources` | List lead sources |
| GET | `/api/leads/stages` | List pipeline stages |
| POST | `/api/leads` | Create lead |
| GET | `/api/leads` | List leads |
| GET | `/api/leads/:id` | Get lead |
| GET | `/api/leads/:id/history` | Get lead stage history |
| PUT | `/api/leads/:id` | Update lead & sync stage/status |
| DELETE | `/api/leads/:id` | Delete lead |
| GET | `/api/leads/duplicates` | List duplicate matches |
| GET | `/api/leads/duplicates/:id` | Get duplicate match |
| PATCH | `/api/leads/duplicates/:id/review` | Review duplicate match |
| POST | `/api/leads/duplicates/:id/merge` | Merge duplicate lead into original |
| POST | `/api/activities` | Create activity |
| GET | `/api/activities/lead/:leadId` | Get lead activities |
| GET | `/api/theme/tokens` | Get dark/light design tokens JSON |
| GET | `/ui` | Dark-mode API Explorer UI |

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

Run all tests (requires database access for `tests/api.test.js`):

```bash
npm test
```

Run offline dark-mode & design-token tests:

```bash
npx jest tests/theme.test.js
```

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
