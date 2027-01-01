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
| Subjects, homework, study notes | Working |
| Exams, marks, report cards | Working, no approval step yet |
| Fees, invoices, counter and online payment | Working, being strengthened |
| Attendance | Working. Holidays are not marked yet |
| Reports | Attendance, results and fees, with download |
| Library, messages, settings | Hidden until they are built |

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
docker compose up -d --wait postgres
```

**Backend**

```bash
cd backend
cp .env.local.example .env.local   # ready for the Docker database, no changes needed
npm install
npm run prisma:deploy              # creates the tables
npm run db:seed                    # two demo schools, 294 students
npm run dev                        # http://localhost:5000
```

When `.env.local` exists it is used instead of `.env`, so local work never touches an online database. Files are saved on your disk. Online payment needs Razorpay test keys.

Demo dates are counted from the day you seed. `npm run db:reset` deletes the demo schools and creates them again, dated from today.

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
| Parent of two | `parent@school.com` | `Parent@123` |
| Admin of the second school | `admin@greenvalley.edu` | `Admin@Secure123!` |

## Tests

```bash
cd backend && npm test && npm run test:api && npm run build
cd frontend && npm test && npm run build
```

GitHub runs the same checks on every pull request, and builds a fresh database from the migrations. A Postman collection is in `backend/postman`.

## Documents

- [Plan](docs/PLAN.md): what is being built, in order
- [Product](docs/PRODUCT.md): who uses it and what each screen is for
- [Design](docs/DESIGN.md): colours, type and layout
- [Deployment](docs/DEPLOYMENT.md): Docker and hosting
- [Working rules](AGENTS.md): code and security rules
