# InternConnect Rwanda

A React + Node.js/Express + MongoDB full-stack internship platform.

> The application includes student and company registration, evidence-based verification
> queues, administrator review, internship publishing controls, subscriptions, payments,
> and student applications.

## Technology
- Frontend: React 18, JavaScript, Vite, React Router, Axios, Lucide React
- Backend: Node.js 18+, Express, Mongoose, JWT, Multer
- Database: MongoDB
- Local orchestration: Docker Compose

## Requirements
- Node.js 18+
- npm 9+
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
npm install
npm run dev
```
Before starting, copy `.env.example` to `.env` and set `MONGODB_URI` and a strong `JWT_SECRET`. Run `npm run db:migrate` once to initialize indexes, schools and company plans.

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
Backend (see `backend/.env.example`):
- `MONGODB_URI` defaults to `mongodb://localhost:27017/internconnect_rwanda`
- `JWT_SECRET` must be a long random secret (at least 32 bytes for HS256)
- `JWT_EXPIRATION_MS` defaults to `86400000`
- `GEMINI_API_KEY` enables administrator-triggered AI metadata reviews; never commit this key
- `GEMINI_MODEL` defaults to `gemini-2.5-flash`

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
- `POST /api/internships` — COMPANY_SUPERVISOR only; requires an approved company and an active subscription with remaining position quota
- `POST /api/internships/{id}/applications` — STUDENT only; requires approved student verification and an uploaded school introduction letter
- `GET /api/applications/mine` — STUDENT only

## Roles
`STUDENT`, `COMPANY_SUPERVISOR`, `PLATFORM_ADMIN`, `ADMIN`.

No public endpoint creates administrator accounts. A secure initial admin bootstrap
process must be implemented for a real deployment.

## Project organization
See `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` for module boundaries and the
remaining business workflows.


## Verification and company plans

- Students submit a school code, admission number and student ID document. The school code is checked against the active school directory; administrators review the evidence and approve, reject, or request more information.
- Companies submit their business registration number and registration certificate. Administrators review the submitted details and documents before the company can subscribe or publish positions.
- Admin verification queues are available at `/api/admin/student-verifications` and `/api/admin/company-verifications`; decisions and review history are audited.
- Optional Gemini metadata consistency checks are available to administrators from the verification queues. The AI receives only limited profile metadata (not student names, contact details, admission numbers or uploaded documents). It cannot establish real-world identity, enrollment, or legal registration and must never replace human checks against the issuing school or official company registry.
- Active company plans are seeded by `cd backend && npm run db:migrate`:

| Plan | Positions | Price |
| --- | ---: | ---: |
| Starter | 10 | 10,000 RWF |
| Standard | 20 | 15,000 RWF |
| Premium | 30 | 20,000 RWF |

The migration updates the three active plans and deactivates legacy plan names. Set production secrets in the hosting provider's environment settings; do not place database or Gemini credentials in source control.
