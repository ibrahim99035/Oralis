# Oralis — Interactive 3D Dental Management System

## What it is
A web-based clinical tool for dentists. The centerpiece is an interactive 3D mouth viewer where each of the 32 teeth is a clickable 3D mesh colored by its current dental condition. Dentists click teeth to view and update conditions, add notes, log treatments, and manage patient records.

## Tech stack
- Frontend: React 18, Three.js, Zustand, React Query, TailwindCSS
- Backend: Node.js 20, Express, Prisma ORM
- Database: PostgreSQL 15 (via Supabase)
- Auth: JWT (access token 8h, refresh token 30d)
- Deployment: Vercel (frontend), Railway (backend)

## Tooth numbering
FDI two-digit system. Upper right: 11-18. Upper left: 21-28. Lower left: 31-38. Lower right: 41-48.

## Roles
- Admin: full access, manages dentist accounts
- Dentist: full access to own patients
- Assistant: read-only + can add notes, cannot change conditions

## Key constraint
The 3D viewer must use Three.js with per-tooth mesh objects addressable by FDI number. Each mesh is colored by the tooth's condition. Clicking a mesh opens the tooth detail panel. No game engines.
