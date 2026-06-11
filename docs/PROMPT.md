# EMYC Training Management & Tracking System — Engineering Master Spec

## 1. Product Summary
A multi-branch Training Operations & Reporting Portal for **EMYC** built for field trainers (mobile-first) and headquarters leadership (desktop analytics & reporting).

### Locked Decisions
- **UI Language:** English only.
- **Calendar:** Gregorian Calendar (`YYYY-MM-DD` in DB, readable GC dates in UI).
- **Cohorts/Batches:** Enabled (`Branch` + `Course` + `Cohort`).
- **Scoring:** Per-Module **Practical** and **Theoretical** scores.
- **Trainee Accounts:** **NO trainee login accounts in v1.** Only `super_admin` and `trainer` authenticate. Trainee-to-Training feedback uses a public cohort share link/QR (`/feedback/[token]`).
- **Hosting:** Vercel (Next.js App Router) + Supabase (PostgreSQL, Auth, RLS, Storage).
- **Installable PWA:** Native Next.js App Router PWA (`src/app/manifest.ts`, `public/sw.js`, `public/offline.html`, and PNG icons) compatible with Next.js 16 Turbopack for Android & iOS home-screen installation without `next-pwa`; service worker never caches Supabase API calls, auth routes, or `/api/*`.

## 2. Tech Stack & Conventions
- **Framework:** Next.js (App Router), TypeScript (`strict: true`), Tailwind CSS, `shadcn/ui`, `lucide-react`.
- **Backend & DB:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`).
- **Validation & Forms:** `zod`, `react-hook-form`, `@hookform/resolvers`.
- **Charts & Exports:** `recharts` for dashboard charts, `papaparse` (or custom safe RFC-4180 CSV builder) for Excel-compatible CSV exports, `@react-pdf/renderer` (or `jspdf` + `jspdf-autotable`) for PDF reports.
- **Design Aesthetic:** Clean, minimalist, grid-aligned utilitarian interface (crisp typography, high contrast, mobile-first touch targets, zero clutter, no heavy drop shadows).

## 3. Hard Architecture & Security Rules
1. **Never overwrite or read `.env.local` values into logs or source files.**
2. **Defense in Depth:** Enforce role & branch isolation in BOTH Supabase RLS (`0001_initial_schema.sql`) AND Next.js Server Actions / Route Handlers.
3. **Never use `SUPABASE_SERVICE_ROLE_KEY` in client components.** Only use the admin client inside server-only admin routes (e.g., creating trainer auth accounts as `super_admin`).
4. **Validate every Server Action / API payload with Zod** before touching Supabase.
5. **Mobile-First Attendance:** Daily attendance defaults all active cohort trainees to `present`; trainers tap exceptions (`absent`, `late`, `excused`) and batch-upsert in one save.
6. **Exact Math Definitions:**
   - **Progress %:** `(completed_modules / total_course_modules) * 100` (0 if course has 0 modules).
   - **Dropout Rate %:** `(dropped_out_enrollments / total_enrollments) * 100`.
   - **Unique Trainee ID:** Generated in PostgreSQL via trigger (`EMYC-<BRANCH_CODE>-<YY>-<NNNN>`). Never generate IDs on the client.

## 4. Target Folder Structure
```text
src/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx              # Authenticated shell + responsive nav
│   │   ├── page.tsx                # Dashboard overview & analytics
│   │   ├── admin/                  # Super Admin only: branches, courses, cohorts, trainers
│   │   ├── trainees/               # Trainee directory, registration, profile detail
│   │   ├── attendance/             # Fast mobile bulk daily attendance
│   │   ├── progress/               # Per-module completion & practical/theory scores
│   │   ├── feedback/               # Trainer notes + view Trainee feedback + QR link copy
│   │   └── reports/                # Filtered reports + CSV/PDF export
│   ├── feedback/[token]/page.tsx   # Public anonymous/named Trainee feedback form
│   └── api/                        # Route handlers (exports, admin user provisioning)
├── components/
│   ├── ui/                         # shadcn/ui components
│   ├── layout/                     # Sidebar, mobile bottom nav, topbar
│   └── features/                   # Feature-scoped components
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser client (@supabase/ssr)
│   │   ├── server.ts               # Server component / action client
│   │   ├── admin.ts                # Service-role client (server-only)
│   │   └── middleware.ts           # Session refresh + route protection
│   ├── validations/                # Zod schemas
│   └── utils.ts
└── types/
    └── database.ts                 # TypeScript types matching 0001_initial_schema.sql

    5. Vertical-Slice Execution Plan
Work strictly one slice at a time. Stop after each slice, run npm run build (must exit 0), and await user approval before starting the next slice.

Phase 0 (Foundation): Next.js + TS + Tailwind + shadcn/ui setup, Supabase client helpers, middleware, types/database.ts, health check, clean build.

Slice 1 (Auth & Admin Setup): Login/logout, role guard, Super Admin CRUD for Branches, Courses + Ordered Modules, Cohorts (with feedback_token), and Trainer account provisioning.

Slice 2 (Trainees & Enrollments): Trainee registration (auto Unique ID, photo upload to trainee-photos/<branch_id>/...), cohort enrollment, status changes (active/completed/dropped_out), search & branch-scoped directory.

Slice 3 (Attendance & Per-Module Progress): Mobile-first bulk daily attendance screen + per-module completion checkboxes and Practical/Theoretical score entry + auto progress bar.

Slice 4 (Two-Way Feedback): Trainer-to-Trainee structured notes on trainee profile + Public /feedback/[token] page backed by Supabase RPC + QR/link copy button for trainers.

Slice 5 (Dashboard & Exports): KPI cards, branch/course/date/score filters, completion & dropout charts, CSV (Excel) export, and PDF summary report export.