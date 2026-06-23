# API Reference

Base URL: /api
Auth: Bearer token required on all routes except /auth/login and /auth/refresh

## Auth
POST /auth/login          body: { email, password }
POST /auth/refresh        cookie: refreshToken
POST /auth/logout

## Patients
GET    /patients           query: ?search=&archived=false
POST   /patients
GET    /patients/:id
PUT    /patients/:id
DELETE /patients/:id       soft delete

## Teeth
GET    /patients/:id/teeth
GET    /teeth/:toothId
PATCH  /teeth/:toothId     body: { condition, severity, surfaceAffected, mobilityGrade }

## Notes
GET    /teeth/:toothId/notes
POST   /teeth/:toothId/notes   body: { note, visitId? }

## Treatments
GET    /teeth/:toothId/treatments
POST   /teeth/:toothId/treatments
PATCH  /treatments/:id

## Visits
GET    /patients/:id/visits
POST   /patients/:id/visits
GET    /visits/:id
PUT    /visits/:id
POST   /visits/:id/close

## Dentists (admin only)
GET    /dentists
POST   /dentists
PUT    /dentists/:id
PATCH  /dentists/:id/deactivate

## Admin
GET    /admin/audit-logs
GET    /admin/stats

## Response envelope
{ success: true, data: {}, error: null }
{ success: false, data: null, error: { code, message } }
