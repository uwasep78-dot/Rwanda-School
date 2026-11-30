# InternConnect Rwanda

A separated React + Spring Boot + MongoDB full-stack application.

> This release is a runnable MVP foundation. It implements student registration/login,
> JWT security, student profile retrieval, internship listing/creation, and student
> applications. Advanced workflows listed in `docs/ROADMAP.md` are deliberately
> separated for subsequent implementation; they are not represented as completed.

## Technology
- Frontend: React 18, JavaScript, Vite, React Router, Axios, Lucide React
- Backend: Java 17, Spring Boot 3.4, Spring Security, Spring Data MongoDB, JWT
- Database: MongoDB
- Local orchestration: Docker Compose

## Requirements
- Java 17+
- Maven 3.9+
- Node.js 20+
- Docker Desktop (recommended) or MongoDB 7+

## 1. Start MongoDB
From the project root:
```bash
docker compose up -d mongodb
```
Or run MongoDB locally at `mongodb://localhost:27017`.

## 2. Start the backend
```bash
cd backend
mvn spring-boot:run
```
API: http://localhost:8080/api
Health check: http://localhost:8080/api/health

## 3. Start the frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Web app: http://localhost:5173

## Environment variables
Backend:
- `MONGODB_URI` defaults to `mongodb://localhost:27017/internconnect_rwanda`
- `JWT_SECRET` must be a long random secret (at least 32 bytes for HS256)
- `JWT_EXPIRATION_MS` defaults to `86400000`

Frontend:
- `VITE_API_URL` defaults to `http://localhost:8080/api`

For local development, defaults are provided. For production, configure secrets
outside source control, HTTPS, email verification, password recovery, rate limiting,
backups, monitoring and secure document storage.

## Implemented API
- `GET /api/health` — public health check
- `POST /api/auth/register/student` — public student registration
- `POST /api/auth/login` — login, returns JWT
- `GET /api/users/me` — authenticated profile
- `GET /api/internships` — list published internships
- `GET /api/internships/{id}` — internship detail
- `POST /api/internships` — COMPANY_SUPERVISOR only (requires approved company and active subscription in full business workflow; this MVP endpoint currently requires role authentication only)
- `POST /api/internships/{id}/applications` — STUDENT only
- `GET /api/applications/mine` — STUDENT only

## Roles
`STUDENT`, `COMPANY_SUPERVISOR`, `PLATFORM_ADMIN`, `ADMIN`.

No public endpoint creates administrator accounts. A secure initial admin bootstrap
process must be implemented for a real deployment.

## Project organization
See `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` for module boundaries and the
remaining business workflows.
