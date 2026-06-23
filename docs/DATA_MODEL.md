# Data Model

## Entities
Patient, Tooth, ToothNote, Visit, Treatment, Dentist, Document, AuditLog

## Key rules
- Every patient always has exactly 32 Tooth records
- Teeth are auto-created on patient creation via createPatient controller
- Notes are immutable — no update or delete on ToothNote
- Visits lock on close — no edits after closing except by Admin
- FDI tooth numbers are the canonical tooth identifier throughout

## Tooth conditions (enum)
healthy | cavity | filled | crown | missing | root_canal | cracked | bridge | implant | impacted | abscess

## Tooth surfaces (stored as JSON array)
mesial | distal | occlusal | buccal | lingual

## Treatment statuses (enum)
planned | in_progress | completed | cancelled

## Dentist roles (enum)
admin | dentist | assistant
