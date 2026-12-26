# Swetha Hospitals — Reception Dashboard (DEMO)

Full-stack hospital reception & billing dashboard built strictly from the **Swetha Hospitals Reception Dashboard Build Guide (Final Version, December 2026)**.

> **DEMO ONLY**: Uses fictional patient data only. Do **not** enter real patient info, card numbers, CVV, UPI PINs, or bank passwords. Every simulated transaction is labeled **DEMO**.

## Stack
- **Frontend**: React 19 + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`) + React Router + Axios + Lucide Icons
- **Backend**: Node.js + Express 5 + Mongoose 8 + Zod + Helmet + JWT (httpOnly cookie) + bcryptjs + express-rate-limit
- **Database**: MongoDB 8.x **replica set (`rs0`)** — required for ACID transactions

## Key Business Rules Implemented
- **IST calendar dates (`Asia/Kolkata`)**, all timestamps stored in UTC, all money stored in **integer paise**.
- **20-day free OP revisit**: Payment day is Day 1 (`diff >= 0 && diff < 20`). With 25 Dec paid, **13 Jan** is Day 20 (₹0 free) and **14 Jan** is Day 21 (₹200). Free revisits never restart the window; cancelled/refunded visits never start one.
- **One unpaid OP visit per patient** enforced transactionally (patient-document write lock).
- **Shared family phone numbers**: Phone is indexed but **not unique**; search shows all matches.
- **20 beds**: `G01–G07` Non-AC (₹1,500/day), `G08–G10` & `F01–F07` AC (₹2,000/day), `F08–F10` ICU (₹2,000/day total, replaces room charge).
- **Atomic IP admission & bed transfers**: One active admission per patient (partial unique index); transfer day bills the new bed's rate; admission day charged, discharge day not, minimum 1 day.
- **Immutable bills & idempotent payments**: Bills are never edited or deleted. Payments/refunds are separate records with a unique `requestKey` to stop double-click charges. Overpayments rejected server-side.
- **Lab billing**: Separate from OP fee (even on free revisits). OP lab pays at reception before sample; IP lab joins final bill once at discharge.
- **Discharge lifecycle**: Preview → Confirm (optional payment or recorded balance reason) → Final bill → Bed `CLEANING` → Mark cleaned → `AVAILABLE`.
- **Atomic ID sequences**: `SWP-000001`, `SWOP-YYYY-000001`, `SWIP-YYYY-000001`, `SWB-YYYY-000001`, `SWPAY-YYYY-000001`, `SWLAB-YYYY-000001`, and daily `TOKEN-YYYY-MM-DD`.

## Quick Start (Windows PowerShell)

### 1. Start MongoDB as a Replica Set (`rs0`)
Transactions require a replica set. Either use a **MongoDB Atlas** URI in `backend/.env`, OR run the included project-local replica set script on port `27018` (does not conflict with or modify your system MongoDB service on `27017`):

```powershell
# Terminal 1 (from project root)
powershell -ExecutionPolicy Bypass -File .\start-mongo.ps1
```

On the **first run only**, initiate `rs0`:
```powershell
# Terminal 2
cd backend
node scripts/init-rs.js
```

### 2. Seed & Run Backend
```powershell
cd backend
# .env is already pre-configured for local rs0 (see .env.example)
npm test       # Runs 10 unit tests for billing rules
npm run seed   # Seeds 20 beds, 7 lab tests, reception user & fictional demo patients
npm run dev    # Starts API on http://localhost:5000
```

### 3. Run Frontend
```powershell
# Terminal 3
cd frontend
npm run dev    # Opens Vite dev server on http://localhost:5173 (proxies /api -> :5000)
```

### Demo Login
- **Username**: `reception`
- **Password**: `swetha123` (configured in `backend/.env`)

### Pre-Seeded Demo Patients (for Client Demo Script)
- **Aarav Sharma (`SWP-000001`)** & **Priya Sharma (`SWP-000002`)** — share phone `9876543210` (shows family match). Aarav has a paid visit 10 days ago → **eligible for ₹0 free revisit**.
- **Ramesh Rao (`SWP-000003`)** — paid visit 20 days ago → **Day 21 expired, quoted ₹200**.
- **Kavya Nair (`SWP-000004`)** — currently **ACTIVE** in Bed `G01` (Non-AC, 3 days = ₹4,500) + ₹500 medication + ₹2,000 advance → **balance ₹3,000**.

## Screens
- `/login` — Staff login
- `/` — Reception Dashboard (6 KPI cards + today's OP queue + active IP list)
- `/patients` — Registry search & registration
- `/patients/:id` — Full patient timeline, revisit fee status, bills & actions
- `/op/new` — OP visit registration with live server fee quote & vitals
- `/ip/new` — IP admission (available beds only)
- `/beds` — 20-bed status board (mark cleaned / maintenance)
- `/admissions/:id` — Stay history, bed transfer, medication charges (+ void), lab orders, advance pay, interim bill, discharge
- `/lab/new` — OP/IP lab order creation with server price list
- `/bills/:id` — Immutable bill view, DEMO payment/refund recording
- `/receipt/:id` — Printable A4 receipt with large **DEMO** watermark (`window.print()`)

## End-to-End Verification
Run the automated integration test suite (spins up an isolated temporary MongoDB replica set, seeds it, tests all 15 checklist scenarios, and cleans up):
```powershell
cd backend
node test/integration.mjs
```
