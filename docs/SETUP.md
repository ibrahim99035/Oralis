# Local Development Setup

## Prerequisites
- Node.js 20+
- Docker (for local Postgres if not using Supabase)
- Git

## Steps
### 1. Clone and install
git clone <repo>
cd oralis
cd backend && npm install
cd ../frontend && npm install

### 2. Environment variables
backend/.env:
DATABASE_URL=postgresql://...
JWT_SECRET=<256-bit random string>
JWT_REFRESH_SECRET=<different 256-bit string>
PORT=4000

frontend/.env:
VITE_API_URL=http://localhost:4000/api

### 3. Database
cd backend
npx prisma migrate dev
npx prisma db seed      # seeds one admin user and sample patient

### 4. Run
# Terminal 1
cd backend && npm run dev
# Terminal 2
cd frontend && npm run dev

### 5. Login
Default admin: admin@oralis.dev / changeme123
