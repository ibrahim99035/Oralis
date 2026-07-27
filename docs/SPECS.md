# Oralis — Product Specification

## Target Market
Small dental clinics in Egypt. English-only UI for now.

## Architecture
- **Frontend:** React 18, TanStack Router, TanStack Start (SSR), R3F (3D), Zustand, TailwindCSS, shadcn/ui
- **Backend:** Supabase (Postgres + Auth + RLS), no Express/Prisma layer
- **Build:** Vite, manually configured

---

## Current State (2026-07-26)

### ✅ Built & Working

| Feature | Frontend | Backend | Notes |
|---|---|---|---|
| Auth (email/password) | ✅ | ✅ | Sign in/up, session persistence |
| Roles (admin/dentist/assistant) | ✅ | ✅ | RLS-enforced with app_role enum |
| Multi-tenancy schema | ❌ | ✅ | clinics, clinic_members tables + RLS |
| Clinic invites + accept | ❌ | ✅ | DB functions + clinic_invites table |
| Stripe billing fields | ❌ | ✅ | stripe_customer_id, stripe_subscription_id, seat_limit |
| Patient CRUD | ✅ | ✅ | Create, edit, archive, search by name/phone |
| Tooth charting (32 FDI) | ✅ | ✅ | 11 conditions, 5 surfaces, severity, mobility, shade |
| Visits (open/close) | ✅ | ✅ | Single-open constraint, chief complaint |
| Treatments (per tooth) | ✅ | ✅ | Free-text type, status workflow |
| Tooth notes (append-only) | ✅ | ✅ | Per tooth per visit, author tracking |
| Condition history | ✅ | ✅ | Automatic audit trail |
| Perio charting (6-point) | ❌ | ✅ | Table exists (_perio_charts_), no UI |
| CDT codes reference | ❌ | ✅ | 13 codes seeded, no UI picker |
| Insurance fields | ❌ | ✅ | Text fields on patients table |
| Treatment plan signatures | ❌ | ✅ | Table exists, no UI |
| Document management | ✅ | ✅ | Storage bucket + per-tooth/per-patient docs |
| Audit log | ✅ | ✅ | Trigger-based, admin viewer |
| Admin stats | ✅ | ✅ | Counts, top conditions, clinician mgmt |
| 3D tooth viewer | ✅ | ✅ | R3F procedural geometry, condition coloring |
| 2D FDI chart | ✅ | ✅ | Color swatches, tooth selection |

### ❌ Not Yet Built

#### Clinic Operations
- Appointment scheduling (calendar, slots, provider availability, operatories)
- Inventory / supplies tracking
- Lab case tracking
- Patient recall system

#### Financial
- Fee schedules (CDT code → price)
- Invoicing & receipts
- Payment tracking (cash, InstaPay, Fawry, cards)
- Expense tracking
- ETA e-invoicing (Egyptian Tax Authority)
- Insurance claims
- Day sheet / end-of-day report

#### Patient Communication
- WhatsApp integration
- SMS/email reminders
- Recall campaigns

#### Clinical Completeness
- Expanded condition enum (add: cavity, root_canal, cracked, bridge, abscess, impacted, supernumerary, diastema, rotation, transposition)
- ICD-10 diagnosis codes
- E-prescriptions
- Medical history forms
- Consent forms
- CDT code picker in treatment UI
- Perio charting UI
- Treatment plan grouping with pricing

#### Production Readiness
- License file
- Deployment documentation
- Clean branding (Oralis)
- Remove Lovable references

---

## Build Order (Priority)

### Sprint 1: Multi-Tenant Frontend
Enable clinic onboarding — required before any user can use the system.

1. Clinic Zustand store (current clinic, available clinics, setter)
2. Auth route loads user's clinics after sign-in
3. Clinic selection page (shown if user belongs to >1 clinic or 0 clinics)
4. Clinic creation page (`/clinic/new`) — calls `create_clinic_with_owner()`
5. Accept invite page (`/invite/:token`) — calls `accept_clinic_invite()`
6. Clinic settings page (members list, invite form, pending invites)
7. Clinic switcher in TopBar

### Sprint 2: Financial Foundation
Revenue-generating features for the clinic.

1. Fee schedule table + UI (CDT code → clinic-specific price)
2. Invoices table, invoice items, invoice generation
3. Payment tracking (multiple methods: cash, InstaPay, Fawry, card)
4. Receipt generation (PDF via @react-pdf/renderer)
5. Expense tracking
6. Day sheet / batch report

### Sprint 3: Appointment Scheduling
2. Appointments table (provider, operatory, datetime, duration, status)
3. Weekly calendar view with drag-to-book
4. Provider availability templates
5. Operatory assignment
6. Conflict detection

### Sprint 4: Dental Domain Completion
Core differentiator — fill clinical gaps.

1. Expand tooth condition enum
2. CDT code picker in treatment form
3. Perio charting UI (6-site pocket depths, BOP)
4. Treatment plan grouping with cost estimate
5. E-prescriptions

### Sprint 5: Communication + Reporting
1. WhatsApp Cloud API integration (Edge Function)
2. Appointment reminders
3. Recall scheduler
4. Financial reports (production, collections, AR)
5. Clinical reports (procedure frequency, condition trends)
