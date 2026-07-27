# Oralis / DentalViz 3D — Complete Codebase Reference

> **What it is:** A clinic management system (PMS) for general dental practices, centered on an interactive 3D tooth chart. Used by dentists/assistants during exams — NOT a patient-facing tool.

---

## 1. Project Map

```
app/
├── .env                          # Supabase credentials (anon + service-role keys)
├── .gitignore
├── .prettierignore / .prettierrc
├── AGENTS.md                     # LLM agent context — stack, data model, conventions
├── ORALIS.md                     # High-level project overview
├── README.md                     # Short stub → "see docs/"
├── bun.lock / package-lock.json  # Lockfiles
├── bunfig.toml                   # 24h supply-chain guard for bun install
├── components.json               # shadcn/ui configuration
├── eslint.config.js              # ESLint flat config (TS, React hooks, Prettier)
├── package.json                  # 91 deps, scripts
├── tsconfig.json                 # ES2022, bundler resolution, @/* alias
├── vite.config.ts                # Wraps @lovable.dev/vite-tanstack-config
│
├── docs/                         # Specification docs
│   ├── 3D_VIEWER.md
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATA_MODEL.md
│   ├── patient_management_specs.md
│   ├── SETUP.md
│   └── TOOTH_POSITIONS.md
│
├── public/
│   └── models/README.md          # Instructions for GLB model placement
│
├── src/                          # Application source
│   ├── start.ts                  # TanStack Start bootstrap + error middleware
│   ├── server.ts                 # SSR entry point (error wrapping, h3 recovery)
│   ├── router.tsx                # TanStack Router factory (with query client)
│   ├── routeTree.gen.ts          # Auto-generated route tree
│   ├── styles.css                # Tailwind v4 + design tokens (dark theme)
│   │
│   ├── routes/                   # File-based routing (TanStack Router)
│   │   ├── __root.tsx            # Root shell: HTML head, QueryClientProvider, Toaster
│   │   ├── auth.tsx              # /auth — sign-in / sign-up
│   │   └── _authenticated/       # Protected routes (auth guard in beforeLoad)
│   │       ├── route.tsx         # Layout — session check, redirect to /auth
│   │       ├── index.tsx         # / → redirect to /patients
│   │       ├── admin.tsx         # /admin — stats, clinician mgmt, audit logs
│   │       └── patients/
│   │           ├── index.tsx     # /patients — patient list with search
│   │           ├── new.tsx       # /patients/new — create patient form
│   │           └── $patientId.tsx # /patients/:id — main workspace (3D + chart)
│   │
│   ├── components/
│   │   ├── dental/               # Dental-specific components
│   │   │   ├── TopBar.tsx        # Header: branding, mode/arch toggles, export, sign-out
│   │   │   ├── CaseSidebar.tsx   # Legacy case library sidebar (search, filter, create)
│   │   │   ├── PatientDetailSidebar.tsx  # Patient info, visits, documents, history
│   │   │   ├── Viewer3D.tsx      # React Three Fiber canvas (3D mouth)
│   │   │   ├── ToothChart.tsx    # 2D FDI grid (32 boxes, color-coded)
│   │   │   └── RightPanel.tsx    # Tooth condition editor + notes + treatments + attachments
│   │   └── ui/                   # 45 shadcn/ui components (button, card, select, etc.)
│   │
│   ├── lib/
│   │   ├── utils.ts              # cn() helper (clsx + tailwind-merge)
│   │   ├── error-capture.ts      # Global error/rejection listeners for SSR
│   │   ├── error-page.ts         # Fallback HTML error page renderer
│   │   ├── lovable-error-reporting.ts  # Lovable error reporting bridge
│   │   └── dental/
│   │       ├── fdi.ts            # FDI numbering, arch/tier lookup, ALL_TEETH
│   │       ├── conditions.ts     # Condition→material/color mapping
│   │       ├── build-arch.ts     # Procedural 3D arch + tooth geometry
│   │       └── apply-data.ts     # Bind case data to 3D meshes
│   │
│   ├── integrations/supabase/
│   │   ├── client.ts             # Browser Supabase client (anon key, lazy proxy)
│   │   ├── client.server.ts      # Server-only admin client (service-role key)
│   │   ├── auth-middleware.ts    # Server fn auth guard (Bearer token validation)
│   │   ├── auth-attacher.ts      # Client middleware: attaches Bearer to serverFn RPCs
│   │   └── types.ts              # Auto-generated TS types for the database
│   │
│   ├── store/
│   │   └── dental-store.ts       # Zustand store: case list, active case, selection, mode
│   │
│   ├── types/
│   │   └── dental.ts             # ToothData, GingivaData, DentalCase, enums
│   │
│   ├── data/cases/               # 8 mock JSON cases + index.ts loader
│   │   ├── index.ts              # Vite glob loader → normalize → sort
│   │   └── case-001..008.json
│   │
│   └── hooks/
│       └── use-mobile.tsx        # useIsMobile hook
│
└── supabase/                     # Database & backend
    ├── config.toml               # Local Supabase config
    ├── full_setup.sql            # Complete DDL in one file
    └── migrations/
        ├── 20260623070724_...sql  # Core schema (tables, RLS, triggers)
        ├── 20260623070741_...sql  # Lockdown trigger functions
        ├── 20260623100500_...sql  # tooth_condition_history + visit guard
        └── 20260623120000_...sql  # Documents, audit logs, admin features
```

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend framework** | React 19, TypeScript, JSX |
| **Routing + SSR** | TanStack Router v1 + TanStack Start v1 |
| **3D rendering** | React Three Fiber v9 + Three.js r184 + @react-three/drei v10 |
| **State management** | Zustand v5 (client state) |
| **Server state** | TanStack React Query v5 |
| **Styling** | Tailwind CSS v4 + shadcn/ui (New York style) + tw-animate-css |
| **Icons** | Lucide React v0.575 |
| **Forms** | React Hook Form + Zod + @hookform/resolvers |
| **Auth** | Supabase Auth (JWT, email/password) |
| **Database** | Supabase Postgres (RLS-enforced, no ORM) |
| **File storage** | Supabase Storage (bucket: `patient-documents`) |
| **Build** | Vite v8 + @lovable.dev/vite-tanstack-config |
| **Package manager** | Bun (with bunfig.toml supply-chain guard) |
| **Lint/Format** | ESLint flat config + Prettier |
| **Charting** | Recharts v2 |

---

## 3. Routing Structure

| Path | File | Auth | Purpose |
|---|---|---|---|
| `/` | `__root.tsx` | None (public) | Root layout shell (QueryClient, Toaster, HTML head) |
| `/auth` | `auth.tsx` | None (SSR disabled) | Sign in / Sign up with Supabase Auth |
| `/` | `_authenticated/route.tsx` | **Required** (redirects to /auth) | Auth guard wrapper — verifies session + active status |
| `/` | `_authenticated/index.tsx` | Required | Redirects to `/patients` |
| `/patients` | `_authenticated/patients/index.tsx` | Required | Patient list with search, archive toggle |
| `/patients/new` | `_authenticated/patients/new.tsx` | Required | Create patient form |
| `/patients/$patientId` | `_authenticated/patients/$patientId.tsx` | Required | **Main workspace**: 3D viewer + chart + sidebar + right panel |
| `/admin` | `_authenticated/admin.tsx` | Required + admin role | Admin dashboard (stats, clinician mgmt, audit) |

### Route tree
```
__root__
├── /auth
└── /_authenticated
    ├── /
    ├── /admin
    ├── /patients/
    ├── /patients/new
    └── /patients/$patientId
```

---

## 4. UI Layout (Workspace — `/patients/$patientId`)

```
┌──────────────────────────────────────────────────────────────┐
│  TopBar: Logo | [Natural|Denture|Both] [Upper|Lower|Both]   │  Export JSON  ⏻
├──────────┬─────────────────────────────────┬─────────────────┤
│Patient   │                                 │ RightPanel      │
│Detail    │      Viewer3D (Three.js)        │ Selected tooth  │
│Sidebar   │                                 │ - Condition     │
│          │                                 │ - Surfaces      │
│- Name    │                                 │ - Severity      │
│- DOB     │                                 │ - Mobility      │
│- Alerts  │                                 │ - Shade         │
│- Visit   │                                 │ - Treatments    │
│- Docs    │                                 │ - Notes         │
│- History │                                 │ - Attachments   │
├──────────┴─────────────────────────────────┴─────────────────┤
│  ToothChart: FDI 32-box grid (2 rows of 16) + legend         │
└──────────────────────────────────────────────────────────────┘
```

*On the legacy home view (`/` before redirect), `CaseSidebar` replaces `PatientDetailSidebar`.*

---

## 5. Zustand Store (`dental-store.ts`)

```ts
interface DentalState {
  cases: DentalCase[];          // All loaded cases
  activeCaseId: string | null;  // Currently active case
  selectedFdi: string | null;   // Selected tooth FDI number
  mode: "natural" | "denture" | "both";
  arch: "upper" | "lower" | "both";
  search: string;               // Case search query
  sidebarOpen: boolean;

  // Mutators
  setActiveCase(id) / selectTooth(fdi) / setMode(m) / setArch(a)
  setSearch(q) / toggleSidebar()
  updateTooth(fdi, patch)      // Optimistic local update
  addCase(c)                   // Add or replace case
  importJson(json)             // Parse JSON → addCase
}
```

Helper: `activeCase(state)` — returns the DentalCase matching `activeCaseId`.

---

## 6. Data Model (TypeScript)

### `DentalCase`
```ts
interface DentalCase {
  id: string;
  patient: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  createdAt: string;      // ISO
  diagnosis?: string;
  mode: "natural" | "denture" | "both";
  arch: "upper" | "lower" | "both";
  teeth: ToothData[];     // 32 entries typically
  gingiva: GingivaData[]; // 2 entries (upper + lower)
  notes?: string;
}
```

### `ToothData`
```ts
interface ToothData {
  fdi: string;                // e.g. "11"
  condition: ToothCondition;  // 11 possible values
  severity?: 0 | 1 | 2 | 3;
  shade?: string;             // e.g. "A2"
  surfaces_affected?: string[];  // mesial, distal, occlusal, buccal, lingual
  mobility_grade?: number;    // 0-3
  notes?: string;
  attachments?: string[];
  visible?: boolean;
}
```

### `ToothCondition` (11 values)
- healthy, caries_early, caries_moderate, caries_advanced, filling, crown, implant, missing, wear, calculus, fracture

### `GingivaCondition` (6 values)
- healthy, gingivitis, periodontitis, recession, stomatitis, biofilm

---

## 7. Database Schema (Supabase Postgres)

### Tables

| Table | Purpose | Key Columns |
|---|---|---|
| `dentists` | User profiles (extends auth.users) | id (FK→auth.users), email, full_name, role (enum), is_active |
| `patients` | Patient records | id, full_name, phone, dob, medical_alerts, dentist_id (FK), is_archived |
| `teeth` | Per-tooth state (32 per patient) | id, patient_id (FK), fdi_number, condition, severity, shade, surfaces_affected[], mobility_grade |
| `visits` | Appointment visits | id, patient_id, dentist_id, chief_complaint, status (open/closed), opened_at, closed_at |
| `treatments` | Treatments per tooth per visit | id, tooth_id, visit_id, type, status (planned/in_progress/completed/cancelled) |
| `tooth_notes` | Append-only clinical notes | id, tooth_id, visit_id, author_id, content, created_at |
| `tooth_condition_history` | Audit trail for tooth condition changes | id, tooth_id, visit_id, changed_by, condition, severity, shade, surfaces_affected, mobility_grade |
| `documents` | File metadata | id, patient_id, tooth_id?, uploaded_by, file_path, file_name, mime_type |
| `audit_logs` | System-wide audit trail | id, actor_id, action, entity_type, entity_id, metadata (JSONB) |

### Views
| View | Purpose |
|---|---|
| `condition_stats` | Count of teeth per condition (admin-only) |

### Enums
- `app_role`: admin | dentist | assistant

### Functions
| Function | Purpose |
|---|---|
| `has_role(user_id, role)` | SECURITY DEFINER — checks dentist role |
| `current_role()` | Returns caller's role |

### Key Constraints
- `UNIQUE (patient_id, fdi_number)` on teeth
- `single_open_visit_per_patient` — partial unique index on visits WHERE status='open'
- `tooth_notes` has **no UPDATE/DELETE policies** → append-only

### RLS Policies Summary
| Role | patients | teeth | visits | treatments | tooth_notes | documents | audit_logs |
|---|---|---|---|---|---|---|---|
| **Admin** | CRUD all | CRUD all | CRUD all | CRUD all | CRUD all | CRUD all | SELECT |
| **Dentist** | CRUD own | CRUD own | CRUD own | CRUD own | R + I own | R + I own + D own | — |
| **Assistant** | R all | R all | R all | R all | R + I all | R only | — |

### Triggers
- `on_auth_user_created` → creates dentist row on signup
- `patients_create_default_teeth` → creates 32 healthy teeth rows on patient insert
- `teeth_set_updated_at` / `treatments_set_updated_at`
- `audit_patient_changes_trg` / `audit_patient_creation_trg`
- `audit_visit_changes_trg` / `audit_treatment_changes_trg`
- `audit_dentist_changes_trg`
- `sync_dentist_active_status_trg` → bans/unbans users in auth.users

### Storage
- Bucket: `patient-documents` (private, RLS-enforced)

---

## 8. Component Deep Dive

### 8.1 `TopBar.tsx`
- **Location:** `src/components/dental/TopBar.tsx`
- Branding logo + "DentalViz 3D — Clinical visualization"
- **Mode toggle:** Natural / Denture / Both (updates Zustand `mode`)
- **Arch toggle:** Upper / Lower / Both (updates Zustand `arch`)
- **Export JSON:** Downloads active case as `.json` file
- **Sign out:** Calls `supabase.auth.signOut()`, navigates to `/auth`

### 8.2 `PatientDetailSidebar.tsx`
- **Location:** `src/components/dental/PatientDetailSidebar.tsx`
- **Patient info header:** name, DOB, phone, medical alerts (red)
- **Current Visit section:**
  - No open visit → textarea for chief complaint + "Open Visit" button
  - Open visit → shows open date, CC, "Close Visit" button
- **Attachments section:** upload/view/delete files per patient
- **Visit History:** lists closed visits with note count, treatment count, condition changes

### 8.3 `Viewer3D.tsx`
- **Location:** `src/components/dental/Viewer3D.tsx`
- Uses React Three Fiber `<Canvas>` with:
  - Camera: position [0, 10, 70], FOV 35
  - Ambient + directional lighting
  - `OrbitControls` (damping, distance 20-140)
  - Studio environment
- **Scene component:** builds upper/lower arches via `buildArchGroup()`, applies data via `applyDentalData()`
- **Click interaction:** raycasting → `userData.fdi` → `selectTooth(fdi)`
- **Overlay controls:** Reset view button + Screenshot button
- Procedural geometry (no GLB models — placeholder until real models dropped in `public/models/`)

### 8.4 `ToothChart.tsx`
- **Location:** `src/components/dental/ToothChart.tsx`
- 2D grid of 32 boxes (FDI 11-48) in 2 rows of 16
- Each box colored by condition swatch (`CONDITION_SWATCH`)
- Click selects the tooth (syncs with 3D viewer)
- Shows a 7-item legend below the chart

### 8.5 `RightPanel.tsx`
- **Location:** `src/components/dental/RightPanel.tsx`
- **Header:** shows selected FDI number + arch + tooth type
- **Condition & Status section:**
  - Condition dropdown (11 options)
  - Surfaces affected: 5 checkboxes (mesial, distal, occlusal, buccal, lingual)
  - Severity input (0-3) + Mobility input (0-3)
  - Shade input (text, e.g. "A2")
- **Treatments section:**
  - Lists existing treatments with status dropdown (planned/in_progress/completed/cancelled)
  - "Add treatment" input + button
- **Clinical Notes section:**
  - Append-only chronological list (author + timestamp)
  - Textarea + "Save Note" button
- **Tooth Attachments section:**
  - Lists per-tooth documents with view/delete
  - Upload file input (drag-tooth files)
- **Locking:** All clinical fields disabled when no open visit exists or user is assistant
- **Persistence:** Each edit fires a `useMutation` to Supabase (update `teeth` + insert `tooth_condition_history`)

### 8.6 `CaseSidebar.tsx` (Legacy)
- Used only on the old home page (before `/` → `/patients` redirect)
- Lists mock cases from `src/data/cases/`
- Search filter + "New Case" button
- Not used in the current patient detail workflow

---

## 9. Library Utilities

### 9.1 `fdi.ts`
- Defines all FDI tooth arrays: `UPPER_RIGHT`, `UPPER_LEFT`, `LOWER_LEFT`, `LOWER_RIGHT`
- `UPPER_ARCH` = right+left (16 teeth)
- `LOWER_ARCH_LR` = lower right reversed + lower left (16 teeth)
- `ALL_TEETH` = combined 32 teeth
- `archOf(fdi)` → "upper" | "lower"
- `toothType(fdi)` → "incisor" | "canine" | "premolar" | "molar"
- `meshName(fdi)` → `"tooth_<FDI>"`

### 9.2 `conditions.ts`
- `TOOTH_CONDITION_LABEL` — human-readable labels for all 11 conditions
- `GINGIVA_CONDITION_LABEL` — labels for 6 gingiva conditions
- `toothMaterialFor(condition, severity)` → Three.js `MaterialSpec` (color, roughness, metalness, emissive, opacity, visible)
- `gingivaMaterialFor(condition, severity)` → MaterialSpec for gingiva
- `CONDITION_SWATCH` — hex color map for the 2D chart

### 9.3 `build-arch.ts`
- `buildArchGroup("upper" | "lower")` → Three.js `Group`
- Uses procedural geometry:
  - **Incisor:** Box (2.2×6×1.4)
  - **Canine:** Cone (r=1.4, h=7)
  - **Premolar:** Cylinder (r1=1.6, r2=1.4, h=5.5)
  - **Molar:** Box (3.4×4.8×3.2)
- Arch curve: ellipse (radiusX=28, radiusZ=34)
- Gingiva: flattened half-torus
- **Known issues:** upper/lower overlap, uneven spacing, inconsistent orientation, flat gingiva (documented in AGENTS.md)

### 9.4 `apply-data.ts`
- `applyDentalData(root, case, selectedFdi)` — traverses Three.js scene tree
- For each mesh named `tooth_<FDI>`: applies material from case data
- Selected tooth gets cyan emissive highlight (#22d3ee)
- For `gingiva_upper` / `gingiva_lower`: applies gingiva material
- Missing teeth: `mesh.visible = false`

---

## 10. Authentication Flow

```
┌─────────────┐        ┌──────────────┐        ┌─────────┐
│  /auth page │ ──→    │ supabase.auth│ ──→    │ JWT     │
│ signIn/signUp│        │ .signInWith  │        │ session │
│             │        │ Password()   │        │ (local  │
│             │        │              │        │ storage)│
└─────────────┘        └──────────────┘        └────┬────┘
                                                    │
                    ┌───────────────────────────────┘
                    ▼
┌──────────────────────────────────┐
│ _authenticated/route.tsx         │
│ beforeLoad: supabase.auth        │
│ .getUser() + .from("dentists")   │
│ .select("is_active")             │
│ → redirect to /auth if fail       │
└──────────────────────────────────┘
```

- All `/auth` and authenticated routes have `ssr: false` (client-side rendering only)
- `auth-attacher.ts` middleware attaches Bearer token to serverFn RPCs
- `auth-middleware.ts` validates Bearer tokens in server functions
- Admin routes additionally check `current_role()` RPC

---

## 11. Supabase Migrations (4 files)

### Migration 1 — Core Schema (`20260623070724_...`)
- Creates enum `app_role`
- Creates tables: `dentists`, `patients`, `teeth`, `visits`, `treatments`, `tooth_notes`
- Creates RLS helper functions: `has_role()`, `current_role()`
- Creates all RLS policies
- Creates triggers: `handle_new_user()`, `create_default_teeth()`, `set_updated_at()`

### Migration 2 — Lockdown (`20260623070741_...`)
- Adds `SET search_path = public` to `set_updated_at()`
- Revokes EXECUTE on trigger functions from public/anon
- Grants EXECUTE on RLS helpers to authenticated only

### Migration 3 — History + Guard (`20260623100500_...`)
- Creates `tooth_condition_history` table
- RLS policies for history (dentists see own, assistants read)
- Partial unique index: `single_open_visit_per_patient`

### Migration 4 — Docs + Audit + Admin (`20260623120000_...`)
- Creates `storage.objects` policies for `patient-documents` bucket
- Creates `documents` table + RLS
- Creates `audit_logs` table + RLS (admin-only SELECT)
- Creates 5 audit trigger functions:
  - `audit_patient_changes()` (UPDATE → archive/unarchive/update)
  - `audit_patient_creation()` (INSERT → patient.create)
  - `audit_visit_changes()` (INSERT open + UPDATE close)
  - `audit_treatment_changes()` (UPDATE status)
  - `audit_dentist_changes()` (UPDATE is_active → activate/deactivate)
- Creates `sync_dentist_active_status()` → bans user in `auth.users`
- Creates `condition_stats` view

---

## 12. Mock Data (`src/data/cases/`)

8 JSON files with sample cases (case-001 through case-008):
- `index.ts` uses Vite `import.meta.glob` (eager) to load all `.json` files
- Normalizes each case to ensure all 32 teeth exist (defaults to healthy)
- Ensures both upper/lower gingiva entries
- Sorts by `createdAt` descending

---

## 13. Key Packages & Versions

| Package | Version | Purpose |
|---|---|---|
| react | ^19.2.0 | UI framework |
| @tanstack/react-router | ^1.168.25 | Routing |
| @tanstack/react-start | ^1.167.50 | SSR framework |
| @tanstack/react-query | ^5.83.0 | Server state |
| @react-three/fiber | ^9.6.1 | Three.js React renderer |
| @react-three/drei | ^10.7.7 | Three.js helpers |
| three | ^0.184.0 | 3D engine |
| @supabase/supabase-js | ^2.108.2 | Supabase client |
| zustand | ^5.0.14 | Client state |
| tailwindcss | ^4.2.1 | CSS framework |
| @tailwindcss/vite | ^4.2.1 | Tailwind Vite plugin |
| vite | ^8.0.16 | Build tool |
| zod | ^3.24.2 | Schema validation |
| react-hook-form | ^7.71.2 | Form management |
| recharts | ^2.15.4 | Charts (admin stats) |
| sonner | ^2.0.7 | Toast notifications |
| lucide-react | ^0.575.0 | Icons |
| date-fns | ^4.1.0 | Date formatting |
| class-variance-authority | ^0.7.1 | Component variants (CVA) |
| @hookform/resolvers | ^5.2.2 | Zod resolver for RHF |
| eslint | ^9.32.0 | Linter |
| prettier | ^3.7.3 | Formatter |
| typescript | ^5.8.3 | Type system |

---

## 14. Scripts

| Command | Action |
|---|---|
| `bun run dev` | Start Vite dev server |
| `bun run build` | Production build |
| `bun run build:dev` | Development build |
| `bun run preview` | Preview production build |
| `bun run lint` | ESLint check |
| `bun run format` | Prettier format |

---

## 15. Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Client (Vite) | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client (Vite) | Anon/publishable key |
| `SUPABASE_URL` | Server | Same URL, no VITE_ prefix |
| `SUPABASE_PUBLISHABLE_KEY` | Server | Same key, no VITE_ prefix |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Admin key (bypasses RLS) |
| `SUPABASE_PROJECT_ID` | Both | Project ID reference |

---

## 16. Known Issues & Priorities

### 3D Geometry Issues (build-arch.ts)
- Upper/lower arches visually overlap when arch="both" (only 8 Y units apart)
- Uneven tooth spacing (equal angular steps regardless of tooth width)
- Inconsistent tooth orientation across geometry types
- Gingiva is a flat half-torus, not an anatomical horseshoe shape

### Tier 1 (In Progress)
- Patient management ✅
- Visits (open/close + lock-on-close) ✅
- Tooth charting (surfaces_affected + mobility_grade) ✅
- Treatments ✅
- Append-only notes ✅
- Auth/roles ✅
- Persistence ✅
- Documents/attachments ✅
- Audit logs ✅
- Admin stats ✅

### Tier 2 (Future)
- Reporting
- Advanced filtering
- Export to PDF

### Tier 3 (Deprioritized)
- 3D photorealism / GLB models (this is a charting tool, not a visualization showcase)

---

## 17. Conventions

- **FDI numbering** is the canonical tooth identifier throughout (11-48)
- **Tooth condition changes, notes, and treatments** should be tagged with the currently open visit's ID
- **Role checks** must be enforced via RLS on the backend, not just hidden in the UI
- **No Express/Prisma layer** — Supabase client talks directly to Postgres via RLS-enforced policies
- **Append-only notes** — `tooth_notes` has no UPDATE/DELETE policies
- **New patient** → trigger auto-creates 32 healthy teeth
- **New auth user** → trigger creates a dentist row