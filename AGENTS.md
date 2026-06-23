# DentalViz 3D — Agent Context

## What this is
A clinic management system (PMS) for general dental practices, centered on an
interactive 3D tooth chart. NOT a patient-facing education/sales tool — this
is a charting and practice-management tool used by dentists/assistants during
exams. Speed and accuracy of charting matter more than visual fidelity.

## Stack
- Frontend: React 18, TanStack Router + TanStack Start (SSR), React Three
  Fiber + Three.js (3D viewer), Zustand (client state), TailwindCSS,
  shadcn/ui
- Backend: Supabase (Postgres + Auth + RLS). NOT Lovable Cloud — this is a
  self-owned Supabase project. No Express/Prisma layer; Supabase client
  talks directly to Postgres via RLS-enforced policies.
- Build: Vite, manually configured (no third-party Lovable build wrapper).

## Project structure
src/
  routes/                     # TanStack Router routes
    __root.tsx                # root layout/shell
    _authenticated/           # routes requiring a session, redirect to /auth if none
    auth.tsx                  # login/signup screen
  components/dental/
    TopBar.tsx                # header: mode/arch toggles, export
    CaseSidebar.tsx            # patient/case list, search, new case
    Viewer3D.tsx               # React Three Fiber canvas
    ToothChart.tsx             # FDI 32-box grid, synced with 3D view
    RightPanel.tsx             # selected-tooth editor
  components/ui/               # shadcn/ui kit
  lib/dental/
    fdi.ts                     # FDI numbering, tooth-type lookup
    conditions.ts               # condition -> color/material mapping
    build-arch.ts               # procedural tooth/gingiva geometry
    apply-data.ts                # binds case data onto 3D meshes
  integrations/supabase/
    client.ts                   # browser Supabase client (anon key)
    client.server.ts            # server-only Supabase client (service role key)
    auth-middleware.ts           # server-side auth check for protected routes
    auth-attacher.ts              # attaches session to outgoing requests
  store/dental-store.ts          # Zustand store — active patient/visit/tooth selection
  types/dental.ts                 # ToothData, GingivaData, DentalCase types
supabase/
  migrations/                     # SQL migrations, applied in order

## Data model (current Supabase schema)
Tables: dentists, patients, teeth, tooth_notes, visits, treatments, documents, audit_logs
- Roles live on `dentists.role`: admin | dentist | assistant
- A `has_role()` security-definer function backs RLS policy checks
- New auth user -> trigger creates a `dentists` row (default role: dentist)
- New patient -> trigger auto-creates 32 `teeth` rows (FDI 11-48, all healthy)
- `tooth_notes` has no UPDATE/DELETE policies -> append-only by design
- RLS: admins see everything; dentists see only their own patients/visits/
  teeth/treatments; assistants can read everything but can only INSERT into
  tooth_notes (cannot change tooth conditions or treatment status)

## Tooth condition enum (current)
healthy | caries_early | caries_moderate | caries_advanced | filling | crown
| implant | missing | wear | calculus | fracture
(Note: original spec used a different enum — cavity, root_canal, cracked,
bridge, abscess, impacted — not yet reconciled. Flag before adding more
conditions.)

## Known gaps / priorities (see full requirements doc if available)
Tier 1 (core, in progress): patients, visits (open/close + lock-on-close),
tooth charting (surfaces_affected + mobility_grade), treatments, append-only notes, 
auth/roles (done), persistence (done), documents/attachments (done), audit logs (done), admin stats (done).
Tier 2: Reporting, advanced filtering, export to PDF.
Tier 3 (deprioritized): 3D photorealism/GLB models — this is a charting
tool, not a visualization showcase; a clear, correctly-arranged schematic
is sufficient. Do not add GLB models or PBR/texture work unless explicitly
asked.

## Known 3D geometry issues (not yet fixed)
In build-arch.ts: upper/lower arches overlap visually when Arch="Both"
(only separated by 8 units on Y, camera angle doesn't distinguish them);
tooth spacing uses equal angular steps regardless of tooth width, causing
uneven gaps/crowding; tooth orientation via lookAt()+rotateX()+conditional
rotateZ() is inconsistent across geometry types; gingiva is a flat half-torus,
not an anatomical horseshoe shape.

## Environment variables
VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY   (client-side, build-time)
SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY              (server-side, no VITE_ prefix)
SUPABASE_SERVICE_ROLE_KEY                            (server-only, never expose to client)

## Conventions
- FDI numbering is the canonical tooth identifier throughout (11-48)
- Tooth condition changes, notes, and treatments should be tagged with the
  currently open visit's id when one exists
- Role checks must be enforced via RLS on the backend, not just hidden in
  the UI