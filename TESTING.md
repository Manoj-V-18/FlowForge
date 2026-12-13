# FlowForge — Quality Assurance & Test Report

This document tracks the backend, frontend, and API test suites, bugs discovered during code audit and QA, applied fixes, and known limitations.

---

## 1. Test Commands

### Backend (Jest + Supertest + Real MongoDB)
```powershell
cd d:\AI_Agent\Frigga_Project\server
npm install
npm test
```

### Frontend (Vitest + React Testing Library + jsdom)
```powershell
cd d:\AI_Agent\Frigga_Project\client
npm install
npm test
npm run build
```

### Postman API Verification
Import [FlowForge.postman_collection.json](postman/FlowForge.postman_collection.json) into Postman, ensure `server` is running on `http://localhost:5000`, and run the collection requests in order (`Health Check` → `Auth` → `Workflows` → `Webhooks` → `Runs` → `Dashboard` → `Workspace`).

---

## 2. Backend Test Scenarios (`server/tests/`)

| Suite | Coverage Area | Key Scenarios | Expected Result | Actual Result |
| :--- | :--- | :--- | :--- | :--- |
| `foundation.test.js` | Express & Errors | `GET /api/health`, unknown route `404`, malformed JSON `400 INVALID_JSON` | Consistent `{ success, data/error }` JSON responses | **Passed** (verified in initial 3-suite run: 10/10 tests) |
| `auth.test.js` | Authentication | Register + bcrypt hash, duplicate email `409`, Zod `400`, login valid/invalid `401`, `/api/auth/me` missing/invalid/expired/valid JWT | Passwords hashed, `password` never serialized, JWT verified | **Passed** (verified in initial 3-suite run: 10/10 tests) |
| `models.test.js` | Schemas & Isolation | `User`, `Workflow`, `WorkflowRun` MongoDB persistence, status enum check, `assertOwnership` `403` isolation | Owner allowed; cross-user blocked with `403` | **Passed** (verified in initial 3-suite run: 10/10 tests) |
| `workflow.test.js` | Workflow CRUD & Validation | `POST`/`GET`/`PUT`/`PATCH status`/`DELETE`, empty actions `400`, invalid types/operators `400`, graph cycles & dangling edges `400`, search/filter/pagination, ownership `403`, cascading delete | Valid workflows persist; invalid configs/graphs rejected; only owner accesses | Pending local `npm test` run |
| `execution.test.js` | Execution, Condition, Action & Failure Handling | Condition `TRUE` (sequential actions + MongoDB `AutomationRecord` & `Notification`), Condition `FALSE` (actions skipped), invalid `triggerData` `400`, missing/incompatible condition & template fields (`failed`), unconfigured `sendEmail` failure + downstream skip, inactive workflow `409`, `idempotencyKey` deduplication `409`, cross-user `401`/`403` | Failed workflows never marked `success`; logs & durations recorded accurately | Pending local `npm test` run |
| `triggers.test.js` | Webhooks & `node-cron` Scheduler | One-time `ff_wh_...` secret, SHA-256 `webhookTokenHash` non-exposure, `POST /api/webhooks/:workflowId` auth & execution, secret rotation, invalid cron `400`, duplicate job prevention, stop on pause/delete, reload active schedules from MongoDB on restart | Secrets never leaked; single job per workflow; schedules survive restart | Pending local `npm test` run |
| `dashboard.test.js` | Dashboard Aggregations | `401` unauthenticated, zeroed new-user metrics, real counts + `successRate` + daily trends + user isolation | Accurate MongoDB counts and zero-filled daily buckets | Pending local `npm test` run |
| `workspace.test.js` | Workspace Output APIs | `/api/workspace/records`, `/api/workspace/notifications`, mark notification read, `403` cross-user isolation | Users only see and update their own records/notifications | Pending local `npm test` run |

---

## 3. Frontend Test Scenarios (`client/src/tests/`)

| Suite | Coverage Area | Key Scenarios | Expected Result | Actual Result |
| :--- | :--- | :--- | :--- | :--- |
| `auth.test.jsx` | Login & Registration | Login form submit + API error display, expired-session warning banner, registration password length check + submit | Valid forms call auth actions; errors displayed inline | Pending local `npm test` run |
| `dashboard.test.jsx` | Overview Dashboard | New-account onboarding empty state, real KPI & recent activity rendering, API failure banner + Retry button | No fake metrics; Retry reloads data cleanly | Pending local `npm test` run |
| `builder.test.jsx` | Visual Builder, Nodes & Execution | `wouldCreateCycle`, `validateAndMapGraph`, `workflowToGraph`, `NodeInspector` field edit & delete, `TestRunDialog` execution + log rendering, `WorkflowBuilderPage` create & edit | Graph maps accurately to backend schema; cycles blocked; edits persist | Pending local `npm test` run |
| `workflowsAndExecutions.test.jsx` | Workflows & Executions UI | `WorkflowsPage` list + delete confirmation modal, `ExecutionsPage` status filter tabs + empty state, `ExecutionDetailPage` trigger data, condition result, step logs, and failed error banner | Loading, empty, error, and detail states render accurately | Pending local `npm test` run |

---

## 4. Bugs Discovered & Fixes Applied During QA

1. **Test Environment Variable Override (`server/tests/env.setup.js`)**
   - **Bug:** `env.setup.js` set `MONGO_URI_TEST` fallback before `dotenv.config()` ran in `env.js`, causing custom Atlas `MONGO_URI_TEST` values in `.env` to be ignored during `npm test`.
   - **Fix:** Loaded `require('dotenv').config()` at the top of `server/tests/env.setup.js` before applying local fallbacks.

2. **New-Workflow Save & Activate Race Condition (`client/src/pages/WorkflowBuilderPage.jsx`)**
   - **Bug:** Creating a new workflow on `/workflows/new` and calling `navigate('/workflows/' + id, { replace: true })` triggered `useEffect` to re-fetch `GET /api/workflows/:id` while clicking **Activate** or **Test Workflow**, causing a loading flash and risking a stale `isActive` overwrite.
   - **Fix:** Added `loadedWorkflowIdRef` in `WorkflowBuilderPage.jsx` so navigating immediately after creating a workflow does not trigger a redundant fetch/skeleton reset.

3. **Unthrottled Search API Calls (`client/src/pages/WorkflowsPage.jsx`)**
   - **Bug:** Typing in the Workflows search box fired a `GET /api/workflows` request on every keystroke.
   - **Fix:** Added a 250ms debounce (`debouncedSearch`) before calling `listWorkflows`.

4. **Sensitive Request Header Exposure in Execution Logs (`server/src/services/actionEngine.js`)**
   - **Bug:** `http_request` action input logging persisted raw `headers` (which could include `Authorization` or `x-api-key`) into `WorkflowRun.executionLog`.
   - **Fix:** Added `sanitizeConfigForLog()` to redact `authorization`, `x-api-key`, and `x-webhook-token` headers to `'[REDACTED]'` before writing step logs.

5. **401 Handling on Invalid Login Credentials (`client/src/api/axiosClient.js`)**
   - **Bug:** Any `401` response—including wrong password on `/auth/login`—would emit `flowforge:unauthorized` if not filtered.
   - **Fix:** Restricted `flowforge:unauthorized` dispatch to non-auth requests when a stored token was present.

6. **Duplicate Key Error on Repeated Workflow Executions (`server/src/models/WorkflowRun.js`, `server/src/server.js`)**
   - **Bug:** A compound `sparse: true` unique index on `{ workflowId: 1, idempotencyKey: 1 }` still indexes documents when `workflowId` is present and `idempotencyKey` is omitted, causing the 2nd run of any workflow without `idempotencyKey` to fail with `A record with this workflowId already exists` (`E11000`).
   - **Fix:** Replaced `sparse: true` with `partialFilterExpression: { idempotencyKey: { $type: 'string' } }` and added `await WorkflowRun.syncIndexes()` on server startup and test setup.

---

## 5. Known Limitations

1. **In-Process Execution & Scheduling:** Workflows execute synchronously inside the Node.js Express process and scheduled jobs run in-memory via `node-cron`. In a multi-instance horizontal deployment, an external job queue (e.g., BullMQ + Redis) and distributed scheduler lock would be required to avoid duplicate cron runs across instances.
2. **Single Condition Node per Visual Workflow:** The visual builder intentionally limits each workflow to at most one Condition node to maintain a clean 1-to-1 mapping with the backend `Workflow.condition` schema (`enabled`, `field`, `operator`, `value`). Multi-branch DAG routing is a future enhancement.
3. **Email Delivery Requires External SMTP Credentials:** The `sendEmail` action uses `nodemailer` and requires `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` in `server/.env`. Without them, `sendEmail` intentionally fails rather than simulating delivery.
4. **Local Shell Execution Environment:** Automated test commands could not be executed directly by the assistant tool runner due to `powershell` missing from `%PATH%` in the runner environment (`exec: "d:\AI_Agent\Frigga_Project\powershell": executable file not found in %PATH%`). Backend suites (`workflow.test.js`, `execution.test.js`, `triggers.test.js`, `dashboard.test.js`, `workspace.test.js`) and frontend Vitest suites require local terminal execution.
