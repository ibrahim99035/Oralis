# Architecture

## Overview
Three-tier: React SPA → Express REST API → PostgreSQL

## Frontend structure
src/
  components/
    MouthViewer/     # Three.js canvas, tooth meshes, raycasting
    ToothPanel/      # Slide-in panel for tooth detail and notes
    PatientHeader/   # Patient info bar
    Dashboard/       # Landing screen after login
    VisitLogger/     # Open/close visit, log chief complaint
  store/             # Zustand: activePatient, selectedTooth, activeVisit
  hooks/             # usePatient, useTooth, useVisit, useAuth
  api/               # React Query fetchers for all endpoints
  utils/             # toothPositions.js, conditionColors.js, fdiHelpers.js

## Backend structure
src/
  routes/            # One file per resource
  controllers/       # Business logic, one file per resource
  middleware/        # authenticate.js, requireRole.js, errorHandler.js
  prisma/            # schema.prisma, migrations/

## Auth flow
Login → JWT access token (8h) + refresh token (30d, httpOnly cookie)
All API calls: Authorization: Bearer <access_token>
Token refresh: silent, triggered 5 min before expiry

## 3D rendering architecture
- Three.js scene lives in a useRef, NOT in React state
- meshMap: { [toothNumber]: THREE.Mesh } stored in useRef
- Condition changes from React → update mesh material color directly
- Click events: raycaster → userData.toothNumber → Zustand setSelectedTooth
- Render loop: requestAnimationFrame, decoupled from React render cycle
