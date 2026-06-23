# Patient Management Specification (Memory)

## Context
This document serves as a local memory report of the Patient Management screens and logic implemented for the DentalViz 3D application (Oralis).

## 1. Patient List Page (`/patients`)
- **File:** `src/routes/_authenticated/patients/index.tsx`
- **Features:**
  - Displays a list of all patients loaded from Supabase.
  - Automatically joins the `visits` table to fetch the most recent visit timestamp.
  - Includes a search bar that filters dynamically by `full_name` or `phone`.
  - Includes a "Show archived" toggle to display or hide patients with `is_archived = true`.
  - Links to individual patient details or the "Add new patient" screen.

## 2. Add Patient Page (`/patients/new`)
- **File:** `src/routes/_authenticated/patients/new.tsx`
- **Features:**
  - Simple creation form capturing `full_name`, `phone`, `dob`, and `medical_alerts`.
  - Maps the newly created patient to the current authenticated dentist's ID.
  - Upon successful creation (via TanStack React Query mutation), navigates the user to the new patient's detail view.

## 3. Patient Detail Workspace (`/patients/$patientId`)
- **File:** `src/routes/_authenticated/patients/$patientId.tsx`
- **Architecture:** 
  - Subsumes the legacy `/` layout, replacing the `CaseSidebar` with a new `PatientDetailSidebar`.
  - Fetches the `patients` row and `teeth` rows concurrently.
  - Maps backend rows into a `DentalCase` object and injects it into `useDentalStore` (`activeCase`), so the existing 3D tools (`Viewer3D` and `ToothChart`) work immediately with real patient data.

## 4. Patient Detail Sidebar
- **File:** `src/components/dental/PatientDetailSidebar.tsx`
- **Features:**
  - **Header**: Shows demographics, DOB, phone, and highlights medical alerts in red.
  - **Active Visit Section**: 
    - If no visit is open: Presents a textarea for the Chief Complaint and an "Open Visit" button.
    - If a visit is open: Shows the open date, chief complaint, and a "Close Visit" button.
  - **History Section**: Lists all historically closed visits for the patient (descending order), displaying the chief complaint, total recorded notes, treatments, and a summary of condition changes on specific teeth via the `tooth_condition_history` table.

## 5. Right Panel (Tooth Editor) Updates
- **File:** `src/components/dental/RightPanel.tsx`
- **Features & UI Updates:**
  - **Condition & Status:** Added `surfaces_affected` (multi-select checkboxes for mesial, distal, occlusal, buccal, lingual) and `mobility_grade` (0-3 numerical input) alongside the existing condition, severity, and shade fields.
  - **Treatments:** Added a section to list treatments, insert a new treatment (defaulting to 'planned'), and update treatment statuses (`planned`, `in_progress`, `completed`, `cancelled`).
  - **Clinical Notes:** Refactored into an append-only, chronological list showing author and timestamp. Added a text area specifically for appending new notes.
- **Updates & Security Enforcements:**
  - Integrated `useMutation` to push edits (Condition, Severity, Shade, Surfaces, Mobility) directly to the Supabase `teeth` table.
  - Simultaneously inserts a history log record into the `tooth_condition_history` table whenever any of those clinical fields (condition, severity, shade, surfaces_affected, mobility_grade) are mutated, mapping it to the open visit ID.
  - **Locking Logic & Role Permissions:** The panel queries the `current_role` RPC and checks if there is an active `openVisit`. If there is no open visit, or if the user is an `assistant`, ALL clinical fields (Condition, Surfaces, Severity, Mobility, Shade, Treatments) are `disabled`. Assistants can still append new clinical notes if a visit is open.

## 6. Database Guardrails
- **File:** `supabase/migrations/20260623100500_tooth_condition_history_and_visit_constraint.sql`
- **Updates:**
  - Added `tooth_condition_history` table to track every update mapped to visits.
  - RLS policies ensure dentists can only see and insert history for their assigned patients; assistants can only read.
  - Applied a `UNIQUE INDEX` constraint (`single_open_visit_per_patient`) to the `visits` table scoped to `WHERE status = 'open'`. This physically guarantees no race conditions can create multiple simultaneous open visits for a single patient.

## Notes for Future Reference
- **Routing**: TanStack file-based routing requires `bun run dev` to pick up the newly created routes and generate `src/routeTree.gen.ts`. The `_authenticated/index.tsx` was modified to throw a `redirect` to `/patients`.
- **Database Consistency**: When an open visit exists, any note added tags the `visit_id`. Any edits to tooth conditions immediately mutate the baseline state and append a history row.

## 7. Documents / Attachments
- **Storage:** Supabase Storage bucket `patient-documents` holds physical files.
- **Table:** `documents` maps files to `patient_id` and optionally `tooth_id`, tracking the uploading `dentist`.
- **UI:** 
  - `PatientDetailSidebar.tsx` has a patient-level attachments section.
  - `RightPanel.tsx` has a tooth-level attachments section.
- **RLS Restrictions:** Dentists can only upload/read/delete documents for their own patients. Admins can view/delete all. Assistants can view but not upload/delete.

## 8. Audit Logs
- **Table:** `audit_logs`
- **Features:** Append-only log tracking system events mapped to entities (e.g. `patient.create`, `patient.update`, `visit.open`, `visit.close`, `treatment.status_change`, `dentist.activate`).
- **Triggers:** Implemented highly robust PostgreSQL triggers (e.g., `audit_patient_changes`, `audit_visit_changes`, `audit_treatment_changes`, `audit_dentist_changes`) that automatically generate JSON `metadata` capturing before/after states at the DB level.
- **UI:** Visible strictly to Admins under the new Admin Dashboard, filterable by Actor and Action.

## 9. Admin Dashboard & Dentist Management
- **File:** `src/routes/_authenticated/admin.tsx`
- **Features:** 
  - **Stats Engine:** Shows total patients, rolling weekly/monthly visit counts, active clinicians, and top 5 tooth conditions (via `condition_stats` view).
  - **Clinician Directory:** Lists all system users, allows toggling `is_active` status.
  - **Creation Form:** Allows admins to provision new accounts with specific roles.
- **Deactivation Security:** Toggling a dentist to inactive triggers `sync_dentist_active_status()` in Postgres, which hard-updates `auth.users.banned_until` to year 3000, enforcing a ban at the Supabase Auth layer. This absolutely prevents API calls or logins.
- **Protection:** Access is gated by `current_role` RPC check in TanStack `beforeLoad` and protected by RLS queries on the backend.
