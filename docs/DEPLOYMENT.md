# Deployment

Run everything in Docker on one machine, or host the parts online (last section).

---

## Architecture Overview

The system is configured as a multi-container stack connected via an internal bridge network (`schoolhub_network`):

| Service | Technology | Port (Host:Container) | Description |
| :--- | :--- | :--- | :--- |
| **`postgres`** | PostgreSQL 16 (Alpine) | `5432:5432` | Relational database with persistent storage volume (`schoolhub_postgres_data`) and health check. |
| **`backend`** | Node.js 22, Express, Prisma 7, TypeScript | `5000:5000` | REST API + Socket.IO. Applies database migrations and seeds demo data on startup. Local uploads persist in the `schoolhub_uploads_data` volume. |
| **`frontend`** | React 19, Vite, Tailwind CSS, Nginx (Alpine) | `80:80` & `5173:80` | High-performance Nginx web server serving SPA bundles and proxying `/api/` and `/socket.io/` to the backend. |

---

## Quick Start (Single Command)

### 1. Ensure Docker Desktop is Running
Make sure Docker Desktop is launched on your machine.

### 2. Configure Environment (Optional)
The `docker-compose.yml` includes sensible defaults for all services. To override any settings, copy the example file:
```bash
cp .env.example .env
```

### 3. Build & Start the Containers
Run the following command from the project root:
```bash
docker compose up -d --build
```

Docker Compose will:
1. Initialize the PostgreSQL container and verify its health check (`pg_isready`).
2. Build the backend image, apply the database migrations, seed the demo data, and start the Express server.
3. Build the frontend production bundle and serve it via Nginx.

---

## Access Endpoints

Once the containers are up, access the services:

* **Web Application (Frontend):**
  * `http://localhost` (Standard HTTP)
  * `http://localhost:5173` (Vite compatibility port)
* **API Documentation & Endpoints:**
  * Base API: `http://localhost:5000/api/v1`
  * Backend Health Check: `http://localhost:5000/health`
  * Frontend Health Check: `http://localhost/health`
* **PostgreSQL Database:**
  * Host: `localhost`
  * Port: `5432`
  * Database: `school_management_db`
  * User: `postgres`
  * Password: `postgres`

---

## Seeding Initial Demo Data

On its first start the backend creates the platform admin and two demo schools, with a year of timetable, attendance, marks, homework and fees. Later starts leave existing schools alone. It refuses to run against a database on another server, because the demo passwords are public.

To turn this off, set `SEED_ON_START=false` in your `.env`. To re-run it manually:

```bash
docker compose exec backend node dist/seed.js
```

### Default Login Credentials:
* **Super Admin:** `superadmin@platform.com` / `SuperAdmin@Secure123!`
* **School Admin:** `admin@dpa.edu` / `Admin@Secure123!`
* **Teacher:** `amit.sharma@dpa.edu` / `Teacher@Secure123!`
* **Student:** `rahul.sharma@dpa.edu` / `Student@Secure123!`
* **Parent:** `parent@school.com` / `Parent@123`

---

## Useful Management Commands

### View Live Container Logs
```bash
# View logs from all services
docker compose logs -f

# View logs from a specific service
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f postgres
```

### Check Container Status
```bash
docker compose ps
```

### Open an Interactive Shell Inside a Container
```bash
# Backend shell
docker compose exec -it backend sh

# Database shell (psql)
docker compose exec -it postgres psql -U postgres -d school_management_db
```

### Stop the Containers
```bash
# Stop containers without deleting data
docker compose down

# Stop containers and remove persistent volumes — database AND uploaded files (fresh reset)
docker compose down -v
```

---

## Troubleshooting

* **Docker daemon not running:**
  * If you see `failed to connect to the docker API at npipe`, start **Docker Desktop** from the Windows Start menu and wait for the engine to initialize.
* **Port conflicts:**
  * If port `5432` or `5000` is already in use by a local service, modify `POSTGRES_PORT` or `BACKEND_PORT` in your `.env` file.

---

## Hosting online

**Backend on Render (web service)**

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `npm install && npm run build` |
| Start command | `npm start` |
| Environment | `NODE_ENV=production`, `DATABASE_URL`, `CORS_ORIGIN` (the frontend address), both JWT secrets, storage and Razorpay keys |

**Frontend on Cloudflare Pages**

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment | `VITE_API_BASE_URL` = the backend address followed by `/api/v1` |

**Online payments**

In the Razorpay dashboard, add a webhook for the `order.paid` event, pointing at the backend address followed by `/api/v1/webhooks/razorpay`. Put its secret in `RAZORPAY_WEBHOOK_SECRET`. This records a fee even when the parent closes the browser after paying.

**Uploaded files**

Files are opened through the API, which checks who is asking, so the S3 or R2 bucket should be private.

**Sign-in limits**

The API counts failed sign-ins per visitor, so it must know how many proxies sit in front of it. `TRUST_PROXY_HOPS` is 1 in production, which suits Render. Raise it if you add another proxy.

**Database migrations**

Render does not apply migrations by itself. Run this from `backend`, with `DATABASE_URL` set to the online database, whenever a release adds one:

```bash
npx prisma migrate deploy
```

A database created before migrations existed already has the first set of tables. Tell Prisma so, once, before the first deploy:

```bash
npx prisma migrate resolve --applied 0_init
```

The same applies to an older local Docker volume. If its data doesn't matter, `docker compose down -v` is simpler.

Before going live, use new JWT secrets and a new super admin password. The values in this repository are public.
