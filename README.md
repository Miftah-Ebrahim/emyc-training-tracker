<div align="center">

# EMYC Training Management & Tracking System

**Multi-Branch Operations, Attendance, Competency Scoring, Two-Way Feedback & Automated Certification**

[![Live Portal](https://img.shields.io/badge/Live_Portal-emyc.pro.et-0f172a?style=flat-square&logo=vercel&logoColor=white)](https://emyc.pro.et)
[![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-shadcn%2Fui-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PWA](https://img.shields.io/badge/PWA-Installable_Mobile_App-0f172a?style=flat-square&logo=pwa&logoColor=white)](https://emyc.pro.et)

</div>

---

## Overview

The **EMYC Training Portal** replaces fragmented spreadsheets and manual attendance sheets with a single, mobile-first Progressive Web App engineered for multi-center training operations.

Branch trainers (**Site Amirs**) install the portal directly onto their phones to register trainees, record 30-second daily roll-calls, grade practical and theoretical modules, and collect anonymous trainee evaluations via QR code—while Headquarters (**Super Admin**) monitors real-time performance, early dropout risks, and verified completion certificates across every center from one dashboard.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Clients["Field & HQ Clients"]
        HQ["HQ Super Admin<br/>(Desktop / Web)"]
        AMIR["Branch Trainers / Amirs<br/>(Installable Mobile PWA)"]
        TRAINEE["Trainees<br/>(Public QR / Link — No Login)"]
    end

    subgraph App["Next.js 16 App Router (Vercel · emyc.pro.et)"]
        PROXY["proxy.ts Session Guard"]
        ACTIONS["Zod-Validated Server Actions<br/>& Export Route Handlers"]
        UI["Minimalist Swiss UI<br/>(shadcn/ui · Recharts · A4 Print)"]
    end

    subgraph Data["Supabase Backend"]
        AUTH["Supabase Auth<br/>(Staff Accounts)"]
        DB["PostgreSQL + Branch RLS<br/>(12 Tables · Reporting View · Triggers)"]
        RPC["SECURITY DEFINER RPCs<br/>(Public Feedback Gateway)"]
        STORAGE["Private Storage Bucket<br/>(trainee-photos · Signed URLs)"]
    end

    HQ --> PROXY
    AMIR --> PROXY
    TRAINEE --> ACTIONS
    PROXY