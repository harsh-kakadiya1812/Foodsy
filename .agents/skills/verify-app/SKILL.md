---
name: verify-app
description: >-
  Use this skill after making code changes to verify that Foodsy's backend,
  seed script, and frontend build cleanly without errors.
---

# Verify Foodsy Application

Run these checks after completing a feature or phase:

## 1. Backend Verification
1. Check syntax and startup:
   - Run `node --check backend/src/server.js` (or start the server briefly to verify `/api/health` returns `200`).
2. If models changed, run the seed script (`node backend/src/seed.js`) to confirm it completes without errors.
3. Test modified endpoints (e.g., via `curl` or `Invoke-RestMethod`) for both valid requests and unauthorized/invalid requests (`401`, `403`, `409`).

## 2. Frontend Verification
1. Run `npm run build` inside `frontend/` to confirm there are zero JSX, import, or Vite bundling errors.
2. Run `npm run lint` inside `frontend/` (if configured) and fix any reported issues.

## 3. Report Results
- Summarize only the checks actually run and their exact pass/fail output.
