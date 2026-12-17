---
name: build-feature
description: >-
  Use this skill whenever implementing a new Foodsy feature or phase.
  Enforces the standard Spec -> Plan -> Backend -> Frontend -> Verify -> Route Status update workflow.
---

# Build Foodsy Feature (Vertical Slice)

Follow these steps in order whenever adding a feature to Foodsy:

## 1. Check Spec & Rules
1. Read `GEMINI.md` and `SPEC.md` for the feature's exact data models, API routes, and constraints (e.g., server-side pricing, single-restaurant cart, order state machine).
2. Confirm the route status in `GEMINI.md` is `[PLANNED]` or `[IN PROGRESS]`.

## 2. Plan First
- Before editing code, outline:
  - Backend files to create/modify (`models/`, `controllers/`, `routes/`)
  - Frontend files to create/modify (`api/`, `context/`, `components/`, `pages/`)
  - Verification steps

## 3. Implement Backend
1. Update or add Mongoose models in `backend/src/models/` (if changed, update `backend/src/seed.js` too).
2. Add controller logic in `backend/src/controllers/` with `try/catch` and ownership/role checks.
3. Register routes in `backend/src/routes/` and mount them in `backend/src/server.js`.

## 4. Implement Frontend
1. Add API call helpers in `frontend/src/api/api.js` (using native `fetch`).
2. Build or update components and pages in `frontend/src/components/` and `frontend/src/pages/`.
3. Wire routes in `frontend/src/App.jsx` with `ProtectedRoute` where required.
4. Ensure loading, empty, and error states are handled cleanly with Tailwind CSS.

## 5. Verify & Update Status
1. Run the `verify-app` skill checks.
2. Update the implemented routes from `[PLANNED]` to `[DONE]` in `GEMINI.md`.
