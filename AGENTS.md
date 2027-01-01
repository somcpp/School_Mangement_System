# Working rules for SchoolHub

Short on purpose. What to build is in [docs/PLAN.md](docs/PLAN.md), who it is for in [docs/PRODUCT.md](docs/PRODUCT.md), and how it looks in [docs/DESIGN.md](docs/DESIGN.md).

## Stack

- **Backend:** Node 22, Express 4, TypeScript, Prisma 7, PostgreSQL, Zod, Socket.IO, Vitest.
- **Frontend:** React 19, Vite, TypeScript, Tailwind v4, TanStack Query, Radix, Framer Motion, Recharts, Lucide, Vitest.

## How we work

1. One branch per plan step, named like `feat/attendance` or `fix/payments`. Never commit to `main` directly.
2. Commit after each piece that works. Say what changed and why.
3. Merge into `main` only when both test suites and both builds pass, and the screen has been opened and used as every role that can see it.
4. Ask the owner before pushing to GitHub, changing the shared online database, or sending anything to a real service.
5. Delete the branch after merging.

```bash
cd backend && npm test && npm run test:api && npm run build
cd frontend && npm test && npm run build
```

## Security

- **School first.** Every query on school data filters by `schoolId`, including updates and deletes. `schoolId` comes from the signed-in user, never from the request.
- **Then the person.** Being in the school is not enough. Students see themselves, parents see their children, teachers change only the classes they teach. Use the shared checks (such as `assertCanAccessStudent`), never a one-off version.
- **Check ids in the request body.** A class, subject, year or student id must belong to the same school before it is used.
- **Never trust the browser** for prices, amounts, roles or payment results.
- No secrets in code. Settings go through `backend/src/config/env.ts`.
- This repository is public. Describe a security problem by its fix, not by how to abuse it.

## Backend

- Each module in `backend/src/modules/<name>/` has routes (guards and validation), controller (HTTP only), service (rules and database) and schema (Zod).
- Routes use `authenticate`, `requireTenant`, `requireRoles(...)` and `validate(schema)`.
- Services never receive `req` or `res`. They throw `AppError`.
- Related writes go in one `prisma.$transaction`, with any value they depend on read inside it.
- Lists are paged (`page`, `pageSize`, at most 100). No queries inside loops.
- Money is calculated with Prisma `Decimal`, never ordinary numbers.
- School dates use Indian time (Asia/Kolkata).
- Schema changes ship as a migration. No `db push` once migrations exist.

## Frontend

- Server data goes through hooks in `src/hooks/` built on TanStack Query. No fetching in `useEffect`.
- **Never show invented data.** Each screen has a loading, empty, error and ready state.
- Never show success until the server confirms it. Show the server's message when something fails.
- Types match what the API returns. Avoid `any`.
- Use the shared components and colour tokens. No fixed colours in pages.
- Every control works by keyboard, every field has a connected label, and every screen works on a phone.
- Keep files under about 400 lines. Split by feature.

## Tests

- Tests sit beside the code as `*.spec.ts` or `*.spec.tsx`. API tests live in `backend/tests/`, and those in `tests/integration/` use a real local database (`npm run test:api`).
- Unit tests mock the database and every outside service. Tests never use the real `.env`.
- Anything about money, marks, attendance or who can see what needs a test, including one where access is refused.
