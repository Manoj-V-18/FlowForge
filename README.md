# FlowForge — Workflow Automation Platform

**Build workflows. Automate repetitive tasks. Track every execution.**

FlowForge is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) workflow automation platform featuring a node-based visual editor (`@xyflow/react`), real-time manual/webhook/scheduled triggers, conditional rule evaluation, sequential MongoDB/notification/email actions, and a full execution log inspector.

---

## 2. Problem Statement

Developers and operations teams frequently spend time writing repetitive one-off scripts to capture incoming webhook events, filter payloads against business rules, store records in a database, and send alerts—often without centralized execution logs or failure visibility when something breaks.

FlowForge solves this by giving users a single workspace to visually compose trigger → condition → action workflows, run them manually, via authenticated webhooks, or on cron schedules, and inspect every execution step's input, output, duration, and errors.

---

## 3. Project Objectives

- Provide a clean, maintainable, fresher-friendly MERN codebase built with plain JavaScript and clear separation of concerns.
- Replace fake/mock dashboards with real MongoDB-backed workflow persistence, execution logs, and aggregation metrics.
- Support visual graph editing (`@xyflow/react`) that validates connections and maps directly to backend workflow schemas.
- Enforce user authentication (JWT + bcryptjs), strict per-user resource ownership, and hashed webhook secrets.
- Deliver a restrained, production-inspired SaaS UI modeled after modern developer tools (Linear, Stripe Dashboard, Retool).

---

## 4. Key Features

- **JWT Authentication & Ownership Isolation:** Registration, login, protected routes, expired-session detection, and strict user scoping across workflows, runs, records, and notifications.
- **Visual Workflow Builder (`@xyflow/react`):** Drag-and-drop Trigger, Condition, and Action nodes, cycle-preventing edge connections, per-node configuration panel, zoom/pan/fit-to-screen, and in-builder Test Execution modal.
- **Real Trigger Mechanisms:**
  - **Manual Trigger:** Execute workflows directly from the UI or API with custom JSON `triggerData`.
  - **Webhook Trigger:** `POST /api/webhooks/:workflowId` secured with one-time `ff_wh_...` secrets stored as SHA-256 hashes (`webhookTokenHash`) and verified via `crypto.timingSafeEqual`.
  - **Scheduled Trigger:** `node-cron` scheduler supporting cron expressions and intervals, duplicate-job prevention, lifecycle sync on pause/delete, and automatic reload from MongoDB on server restart.
- **Condition Engine:** Supports `equals`, `notEquals`, `greaterThan`, `lessThan`, and `contains` with dot-notation field lookup (`order.amount`), missing-field detection, and operator/type validation.
- **Sequential Action Engine:**
  - `createRecord`: Persists structured documents to MongoDB (`AutomationRecord`).
  - `notification`: Persists in-app notifications (`Notification`).
  - `sendEmail`: Sends email via `nodemailer` SMTP **only** when SMTP environment variables are configured (fails honestly otherwise).
  - Supports template variable interpolation (`{{trigger.email}}`, `{{steps.<actionId>.recordId}}`).
- **Dashboard & Execution Inspector:** Real MongoDB metrics, 7d/14d performance trend chart, recent activity table, filterable execution history, and full step-by-step input/output/duration/error inspection with one-click retry.
- **Workflow Templates & Workspace Data Inspector:** Starter blueprints on `/templates` and live inspection of created records and notifications on `/settings`.

---

## 5. Screenshots

> **Note:** Capture screenshots of your running local instance and save them in [`docs/screenshots/`](docs/screenshots/) using the filenames below before publishing your repository.

| Screen | Expected Path | Description |
| :--- | :--- | :--- |
| Overview Dashboard | `docs/screenshots/overview.png` | Metrics strip, 7d/14d performance chart, quick actions, and recent activity |
| Workflows List | `docs/screenshots/workflows.png` | Searchable/filterable workflows table with status and actions menu |
| Visual Workflow Builder | `docs/screenshots/builder.png` | `@xyflow/react` 3-pane editor (Nodes Library, Canvas, Configuration Panel) |
| Test Workflow Modal | `docs/screenshots/test-run.png` | Live JSON payload execution and step-by-step pass/fail trace |
| Execution Detail View | `docs/screenshots/execution-detail.png` | Trigger payload, condition result, and individual action inputs/outputs |

---

## 6. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, shadcn/ui (Radix Dialog, DropdownMenu, Tooltip), React Router v6, Axios, Lucide React, `@xyflow/react` |
| **Backend** | Node.js, Express.js, Mongoose, `jsonwebtoken`, `bcryptjs`, `zod`, `node-cron`, `nodemailer`, `cors`, `dotenv` |
| **Database** | MongoDB (Local Community Server or MongoDB Atlas) |
| **Testing** | Jest + Supertest (Backend), Vitest + React Testing Library + jsdom (Frontend), Postman |

---

## 7. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        React + Vite SPA (client/)                       │
│  AuthContext ── Axios (+JWT Interceptor) ── Pages & @xyflow/react Canvas│
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTP / JSON (/api/*)
┌───────────────────────────────────▼─────────────────────────────────────┐
│                      Express.js REST API (server/)                      │
│  Routes ──> Auth & Zod Middleware ──> Controllers ──> Services          │
│                                           │                             │
│      ┌────────────────────────────────────┴───────────────────────┐     │
│      │  Execution Engine:                                         │     │
│      │  triggerEngine -> conditionEngine -> actionEngine          │     │
│      │  executionLogger & schedulerService (node-cron)            │     │
│      └────────────────────────────────────┬───────────────────────┘     │
└───────────────────────────────────────────┼─────────────────────────────┘
                                            │ Mongoose ODM
                                ┌───────────▼───────────┐
                                │        MongoDB        │
                                │ users, workflows,     │
                                │ workflowruns,         │
                                │ automationrecords,    │
                                │ notifications         │
                                └───────────────────────┘
```

---

## 8. Backend Folder Structure

```text
server/
├── .env.example
├── jest.config.js
├── package.json
├── src/
│   ├── app.js                                 # Express app, middleware, route mounting
│   ├── server.js                              # DB connect, index sync, cron load, listen
│   ├── config/
│   │   ├── db.js                              # Mongoose connect/disconnect helpers
│   │   └── env.js                             # Environment variable loading & validation
│   ├── middleware/
│   │   ├── auth.middleware.js                 # Bearer JWT verification
│   │   ├── error.middleware.js                # 404 & centralized JSON error formatter
│   │   ├── requestLogger.middleware.js        # HTTP request duration logger
│   │   └── validate.middleware.js             # Zod request validation middleware
│   ├── models/
│   │   ├── User.js
│   │   ├── Workflow.js
│   │   ├── WorkflowRun.js
│   │   ├── AutomationRecord.js
│   │   └── Notification.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── workflow.routes.js
│   │   ├── run.routes.js
│   │   ├── webhook.routes.js
│   │   ├── dashboard.routes.js
│   │   └── workspace.routes.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── workflow.controller.js
│   │   ├── run.controller.js
│   │   ├── dashboard.controller.js
│   │   └── workspace.controller.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── workflow.service.js
│   │   ├── workflowExecutor.js                # Orchestrates steps 1–6
│   │   ├── triggerEngine.js                   # Payload check & idempotencyKey guard
│   │   ├── conditionEngine.js                 # Field/type validation & rule check
│   │   ├── actionEngine.js                    # Variable interpolation & action handlers
│   │   ├── executionLogger.js                 # Timed step logs & run finalization
│   │   ├── schedulerService.js                # node-cron job lifecycle manager
│   │   └── dashboard.service.js               # MongoDB aggregation metrics
│   ├── validators/
│   │   ├── auth.validator.js
│   │   ├── workflow.validator.js
│   │   └── run.validator.js
│   └── utils/
│       ├── ApiError.js
│       ├── apiResponse.js
│       ├── graphUtils.js
│       ├── ownership.js
│       └── webhookToken.js
└── tests/
    ├── env.setup.js
    ├── setup.js
    ├── foundation.test.js
    ├── auth.test.js
    ├── models.test.js
    ├── workflow.test.js
    ├── execution.test.js
    ├── triggers.test.js
    ├── dashboard.test.js
    └── workspace.test.js
```

---

## 9. Frontend Folder Structure

```text
client/
├── .env.example
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    ├── api/
    │   ├── axiosClient.js                     # Base URL, JWT header, 401 expiry handler
    │   ├── authApi.js
    │   ├── workflowApi.js
    │   ├── runApi.js
    │   ├── dashboardApi.js
    │   └── workspaceApi.js
    ├── context/
    │   └── AuthContext.jsx
    ├── lib/
    │   ├── utils.js
    │   └── workflowGraphMapper.js             # React Flow <-> Backend schema mapper
    ├── components/
    │   ├── ui/                                # Button, Input, Dialog, Dropdown, Table, Tooltip, Skeleton
    │   ├── common/                            # StatusBadge, EmptyState, ConfirmDialog, JsonViewer, ToastProvider
    │   ├── layout/                            # AppShell, ProtectedRoute
    │   ├── dashboard/                         # PerformanceChart
    │   └── builder/                           # NodeLibrary, NodeInspector, TestRunDialog, nodes/
    ├── pages/
    │   ├── LoginPage.jsx
    │   ├── RegisterPage.jsx
    │   ├── OverviewPage.jsx
    │   ├── WorkflowsPage.jsx
    │   ├── WorkflowBuilderPage.jsx
    │   ├── ExecutionsPage.jsx
    │   ├── ExecutionDetailPage.jsx
    │   ├── TemplatesPage.jsx
    │   └── SettingsPage.jsx
    └── tests/
        ├── setup.js
        ├── testUtils.jsx
        ├── auth.test.jsx
        ├── dashboard.test.jsx
        ├── builder.test.jsx
        └── workflowsAndExecutions.test.jsx
```

---

## 10. MongoDB Data Models

- **`User` (`users`):** `name`, `email` (unique), `password` (`bcryptjs` hash, `select: false`), `timestamps`.
- **`Workflow` (`workflows`):** `name`, `description`, `userId` (ref `User`), `trigger` (`type`: `manual | webhook | schedule`, `webhookTokenHash` (`select: false`), `webhookTokenLast4`, `config`), `condition` (`enabled`, `field`, `operator`, `value`), `actions[]`, `nodes[]`, `edges[]`, `isActive`, `stats` (`totalRuns`, `successRuns`, `failedRuns`, `lastRunAt`), `timestamps`.
- **`WorkflowRun` (`workflowruns`):** `workflowId` (ref `Workflow`), `workflowName`, `userId` (ref `User`), `triggerSource`, `idempotencyKey` (partial unique index on `{ workflowId, idempotencyKey }`), `status` (`pending | running | success | failed`), `triggerData`, `conditionResult`, `executionLog[]`, `errorMessage`, `startedAt`, `completedAt`, `durationMs`, `timestamps`.
- **`AutomationRecord` (`automationrecords`):** `userId`, `workflowId`, `runId`, `entity`, `data`, `timestamps` (persisted by `createRecord`).
- **`Notification` (`notifications`):** `userId`, `workflowId`, `runId`, `title`, `message`, `isRead`, `timestamps` (persisted by `notification`).

---

## 11. API Documentation

Full endpoint specifications, request/response schemas, error codes, and Postman setup are documented in [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

Summary of route groups:
- `/api/health` — API & MongoDB health check
- `/api/auth` — `POST /register`, `POST /login`, `GET /me`
- `/api/workflows` — `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status`, `POST /:id/webhook-token`, `POST /:id/execute`, `DELETE /:id`
- `/api/webhooks` — `POST /:workflowId` (token-authenticated incoming webhook)
- `/api/runs` — `GET /`, `GET /:id`, `POST /:id/retry`
- `/api/dashboard` — `GET /summary`
- `/api/workspace` — `GET /records`, `GET /notifications`, `PATCH /notifications/:id/read`

---

## 12. Workflow Execution Lifecycle

1. **Receive & Validate Trigger (`triggerEngine.js`):** Verifies `triggerData` is a non-null JSON object and checks optional `idempotencyKey` against `WorkflowRun` to prevent duplicate executions.
2. **Validate Workflow State (`workflowExecutor.js`):** Verifies ownership (for authenticated runs) or webhook token hash (for webhooks), confirms `isActive === true` and `actions.length > 0`, and creates a `WorkflowRun` with `status: 'running'`.
3. **Evaluate Condition (`conditionEngine.js`):** If `condition.enabled === true`, verifies field existence in `triggerData` and operator/type compatibility (`equals`, `notEquals`, `greaterThan`, `lessThan`, `contains`). Missing fields or incompatible types fail the run cleanly.
4. **Execute Actions Sequentially (`actionEngine.js`):**
   - If condition evaluates `false`, all actions are logged as `skipped` and the run finishes as `success` (`conditionResult: false`).
   - If condition evaluates `true`, actions run sequentially with `{{trigger.*}}` and `{{steps.<id>.*}}` variable interpolation. Any action failure halts downstream actions (marking them `skipped`) and sets run `status = 'failed'`.
5. **Persist Logs & Metrics (`executionLogger.js`):** Saves `executionLog`, `errorMessage`, `completedAt`, `durationMs`, and increments `Workflow.stats`.
6. **Return Final Run:** Returns the persisted `WorkflowRun` document.

---

## 13. Installation Instructions

### Prerequisites
- **Node.js** v18+ and **npm** v9+
- **MongoDB** (either MongoDB Community Server running locally on `127.0.0.1:27017` or a MongoDB Atlas cluster URI)

### Clone & Install
```bash
git clone <your-repository-url>
cd Frigga_Project

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

---

## 14. Environment Variable Configuration

Create `.env` files from the provided examples (never commit `.env` files to Git):

```powershell
# Backend (d:\AI_Agent\Frigga_Project\server)
Copy-Item .env.example .env

# Frontend (d:\AI_Agent\Frigga_Project\client)
Copy-Item .env.example .env
```

### `server/.env`
| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Express port (default `5000`) |
| `NODE_ENV` | No | `development` \| `production` \| `test` |
| `MONGO_URI` | Yes | MongoDB connection string for app data |
| `MONGO_URI_TEST` | Yes (for tests) | Separate MongoDB database URI for Jest (`flowforge_test`) |
| `JWT_SECRET` | Yes | Long random string used to sign JWTs |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `CLIENT_URL` | No | Allowed CORS origin (default `http://localhost:5173`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Required only if running `sendEmail` actions |

### `client/.env`
| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | No | Backend API base URL (default `http://localhost:5000/api`) |

---

## 15. Local Development Commands

Run the backend and frontend in two separate terminals:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend App (`http://localhost:5173`):**
```bash
cd client
npm run dev
```

Build frontend for production:
```bash
cd client
npm run build
```

---

## 16. Testing Instructions

Detailed scenarios, bug fixes, and test status are documented in [TESTING.md](TESTING.md).

```bash
# Run backend Jest + Supertest integration suite (requires reachable MongoDB at MONGO_URI_TEST)
cd server
npm test

# Run frontend Vitest + React Testing Library suite
cd client
npm test
```

---

## 17. Example Workflow

**Scenario: High-Score Lead Qualification**
1. Open **Workflows → Create Workflow** (`/workflows/new`).
2. Configure **Trigger:** `Manual trigger` (or `Webhook trigger` for external HTTP POST).
3. Configure **Condition:** `field: score`, `operator: greaterThan`, `value: 80`.
4. Add **Action 1 (`Create Record`):** `entity: "leads"`, `data: { "email": "{{trigger.email}}", "score": "{{trigger.score}}" }`.
5. Add **Action 2 (`Notification`):** `title: "Qualified Lead"`, `message: "Lead {{trigger.email}} saved as {{steps.<action1Id>.recordId}}"`.
6. Connect `Start Workflow → Check Condition → Create Record → Send Notification`, click **Save**, click **Activate**, then click **Test Workflow** with:
   ```json
   {
     "email": "lead@acme.com",
     "score": 92
   }
   ```
7. Inspect the run under **Executions**, and inspect the saved MongoDB record & notification under **Settings**.

---

## 18. Code0 AI Development Experience

FlowForge was built phase by phase using AI-assisted development while keeping every controller, service, Mongoose model, and React component written in straightforward JavaScript so each file can be traced and explained in a technical review. AI assistance accelerated boilerplate scaffolding, Zod validation schemas, and test case authoring, while every architectural boundary, security rule, and edge case was verified and refined manually.

---

## 19. Five Genuine Code0 Development Activities

1. **Layered MERN Architecture & Schema Design:** Structured the backend into `routes → middleware → controllers → services → models` and designed `User`, `Workflow`, `WorkflowRun`, `AutomationRecord`, and `Notification` schemas with clear ownership references and indexes.
2. **Bidirectional Visual Graph Mapping & Cycle Detection:** Built `validateWorkflowGraph` (`server/src/utils/graphUtils.js`) using 3-color DFS and `validateAndMapGraph` / `workflowToGraph` (`client/src/lib/workflowGraphMapper.js`) so React Flow graphs map cleanly to backend workflow execution.
3. **Decoupled Execution & Trigger Engines:** Implemented `triggerEngine.js`, `conditionEngine.js`, `actionEngine.js`, `executionLogger.js`, `workflowExecutor.js`, and `schedulerService.js` (`node-cron` + SHA-256 webhook verification).
4. **Live MongoDB Compound Index Bug Resolution:** Diagnosed an `E11000` duplicate-key failure (`"A record with this workflowId already exists"`) on repeated runs without `idempotencyKey`, caused by `sparse: true` on a compound index, and fixed it with `partialFilterExpression` + `WorkflowRun.syncIndexes()`.
5. **UI/UX Audit & Automated Test Suites:** Fixed tablet drawer overlays, keyboard navigation on clickable table rows, 250ms debounced search, and sensitive header redaction in logs, alongside writing Jest/Supertest and Vitest/React Testing Library suites.

---

## 20. Known Limitations

- **In-Process Execution & Scheduling:** Workflows run synchronously in the Express Node.js process and schedules run via in-memory `node-cron`; multi-instance deployments would require Redis/BullMQ and a distributed lock.
- **Single Condition Node per Visual Workflow:** The visual editor allows up to one Condition node per workflow so graphs map 1-to-1 with `Workflow.condition`.
- **SMTP Required for Email Delivery:** `sendEmail` requires real SMTP credentials in `server/.env` and fails explicitly if unconfigured.

---

## 21. Future Enhancements

- Multi-branch `true`/`false` graph routing with multiple Condition nodes.
- Background job queue (BullMQ + Redis) for long-running actions and automatic retries with backoff.
- Real-time execution status streaming via WebSockets / Server-Sent Events.
- Custom HTTP Request action UI node in the visual builder palette (backend handler already supported).
