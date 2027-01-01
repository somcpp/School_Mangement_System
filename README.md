# SchoolHub

A school management app for Indian schools, Classes 1 to 12. Many schools use one system, and each sees only its own data.

It covers the school day for five kinds of user: platform owner, school admin, teacher, student and parent.

> **Being rebuilt in steps.** [docs/PLAN.md](docs/PLAN.md) shows what is finished and what isn't.

## What works today

| Area | State |
|---|---|
| Sign-in, roles, separate schools | Working |
| Students, teachers, classes, subjects | Working, editing is limited |
| Timetable, notices, calendar | Working |
| Exams, marks, report cards | Working, no approval step yet |
| Fees, invoices, counter and online payment | Working, being strengthened |
| Attendance | Family views work. Taking a register is being fixed |
| Library, messages, settings | Screens only, nothing is saved |

## How it is built

```text
React app  ->  Express API  ->  PostgreSQL
                   |-> file storage (local disk or Cloudflare R2)
                   |-> Razorpay (online fees)
                   |-> Socket.IO (live notifications)
```

- **Backend:** Node 22, Express, TypeScript, Prisma, PostgreSQL, Zod.
- **Frontend:** React 19, Vite, TypeScript, Tailwind, TanStack Query.
- **One application, clear modules.** Each area in `backend/src/modules` has its own routes, controller, service and validation.
- **Many schools, one database.** Every school record carries a `schoolId`, taken from the signed-in user and added to every query.

```text
backend/    API, database schema, demo data, tests
frontend/   React app
docs/       plan, product, design, deployment
```

## Run it on your computer

You need Node 22 and a PostgreSQL database. The quickest database is Docker:

```bash
docker compose up -d postgres
```

**Backend**

```bash
cd backend
cp .env.example .env     # set DATABASE_URL and the two JWT secrets
npm install
npm run prisma:push
npm run prisma:seed
npm run dev              # http://localhost:5000
```

For the Docker database, use `postgresql://postgres:postgres@localhost:5432/school_management_db?schema=public`. File storage uses your disk by default. Online payment needs Razorpay test keys.

**Frontend**, in a second terminal

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173
```

To run everything in Docker instead, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Demo accounts

Created by the seed command, for local use only.

| Role | Email | Password |
|---|---|---|
| Platform owner | `superadmin@platform.com` | `SuperAdmin@Secure123!` |
| School admin | `admin@dpa.edu` | `Admin@Secure123!` |
| Teacher | `amit.sharma@dpa.edu` | `Teacher@Secure123!` |
| Student | `rahul.sharma@dpa.edu` | `Student@Secure123!` |
| Parent | `parent@school.com` | `Parent@123` |

## Tests

```bash
cd backend && npm test && npm run build
cd frontend && npm test && npm run build
```

GitHub runs the same checks on every pull request. A Postman collection is in `backend/postman`.

## Documents

- [Plan](docs/PLAN.md): what is being built, in order
- [Product](docs/PRODUCT.md): who uses it and what each screen is for
- [Design](docs/DESIGN.md): colours, type and layout
- [Deployment](docs/DEPLOYMENT.md): Docker and hosting
- [Working rules](AGENTS.md): code and security rules
