# FlowForge API Documentation

Base URL: `http://localhost:5000/api`

All responses follow a consistent JSON envelope.

### Success Response Envelope
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```

### Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "email", "message": "Please provide a valid email address" }
    ]
  }
}
```

### Common Error Codes
| HTTP Status | Code | Meaning |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Request body or query parameters failed Zod/Mongoose validation |
| `400` | `INVALID_JSON` | Malformed JSON body |
| `400` | `INVALID_ID` | Invalid MongoDB ObjectId parameter |
| `400` | `INVALID_TRIGGER_DATA` | `triggerData` is not a plain JSON object |
| `400` | `GRAPH_CYCLE_DETECTED` | Visual workflow graph contains a cycle or self-loop |
| `400` | `INVALID_GRAPH_EDGE` | Edge references an unknown source or target node |
| `401` | `UNAUTHORIZED` | Missing, invalid, or expired JWT |
| `401` | `INVALID_CREDENTIALS` | Incorrect login email or password |
| `401` | `INVALID_WEBHOOK_TOKEN` | Missing or invalid `x-webhook-token` |
| `403` | `FORBIDDEN` | Resource belongs to another user |
| `404` | `NOT_FOUND` | Route, workflow, or run not found |
| `409` | `EMAIL_IN_USE` | Email already registered |
| `409` | `WORKFLOW_INACTIVE` | Attempted to execute a paused workflow |
| `409` | `DUPLICATE_EXECUTION` | Run with the same `idempotencyKey` already exists |

---

## 1. Health Check

### `GET /api/health`
- **Auth:** Public
- **Response (`200`):**
```json
{
  "success": true,
  "message": "FlowForge API is healthy",
  "data": {
    "status": "ok",
    "db": "connected",
    "uptimeSeconds": 42
  }
}
```

---

## 2. Authentication

### `POST /api/auth/register`
- **Auth:** Public
- **Body:**
```json
{
  "name": "Alex Rivera",
  "email": "alex@flowforge.dev",
  "password": "password123"
}
```
- **Response (`201`):** Returns `{ token, user }` (password is never returned).

### `POST /api/auth/login`
- **Auth:** Public
- **Body:**
```json
{
  "email": "alex@flowforge.dev",
  "password": "password123"
}
```
- **Response (`200`):** Returns `{ token, user }`.

### `GET /api/auth/me`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`200`):** Returns `{ user }`.

---

## 3. Workflows

All `/api/workflows` endpoints require `Authorization: Bearer <token>` and enforce user ownership.

### `GET /api/workflows`
- **Query Parameters:**
  - `search` (optional string, matches `name` or `description`)
  - `status`: `all` | `active` | `inactive` (default: `all`)
  - `triggerType`: `all` | `manual` | `webhook` | `schedule` (default: `all`)
  - `page` (default: `1`), `limit` (default: `10`, max `50`)
- **Response (`200`):** `{ items: Workflow[], pagination: { page, limit, total, totalPages } }`

### `POST /api/workflows`
- **Body:**
```json
{
  "name": "Lead Qualification Flow",
  "description": "Saves qualified leads and creates an alert",
  "trigger": { "type": "webhook", "config": {} },
  "condition": {
    "enabled": true,
    "field": "score",
    "operator": "greaterThan",
    "value": 80
  },
  "actions": [
    {
      "id": "act_1",
      "type": "createRecord",
      "name": "Save Lead",
      "config": {
        "entity": "leads",
        "data": { "email": "{{trigger.email}}", "score": "{{trigger.score}}" }
      }
    },
    {
      "id": "act_2",
      "type": "notification",
      "name": "Notify Team",
      "config": {
        "title": "Qualified Lead",
        "message": "Saved lead {{trigger.email}} ({{steps.act_1.recordId}})"
      }
    }
  ],
  "nodes": [],
  "edges": [],
  "isActive": true
}
```
- **Response (`201`):** `{ workflow }` (and one-time `webhookToken` when `trigger.type === "webhook"`).

### `GET /api/workflows/:id`
- **Response (`200`):** `{ workflow }` (never exposes `webhookTokenHash`).

### `PUT /api/workflows/:id`
- **Body:** Any updatable workflow fields (`name`, `description`, `trigger`, `condition`, `actions`, `nodes`, `edges`, `isActive`).
- **Response (`200`):** `{ workflow }` (includes `webhookToken` if switching to `webhook` for the first time).

### `PATCH /api/workflows/:id/status`
- **Body:** `{ "isActive": true }`
- **Response (`200`):** `{ workflow }` (also starts/stops the `node-cron` schedule for scheduled workflows).

### `POST /api/workflows/:id/webhook-token`
- **Response (`200`):** Rotates the workflow's webhook secret and returns `{ workflow, webhookToken }`.

### `DELETE /api/workflows/:id`
- **Response (`200`):** Deletes the workflow, stops any active cron job, and deletes associated `WorkflowRun` documents.

---

## 4. Workflow Execution & Runs

### `POST /api/workflows/:id/execute`
- **Auth:** `Authorization: Bearer <token>`
- **Body:**
```json
{
  "triggerData": {
    "email": "lead@acme.com",
    "score": 92
  },
  "idempotencyKey": "optional_unique_key"
}
```
- **Response (`201`):** `{ run }` with `status`, `conditionResult`, `durationMs`, and `executionLog`.

### `POST /api/webhooks/:workflowId`
- **Auth:** Header `x-webhook-token: <ff_wh_...>` (or `Authorization: Bearer <ff_wh_...>`)
- **Optional Header:** `x-idempotency-key: <unique_event_id>`
- **Body:** Any JSON object payload.
- **Response (`201`):**
```json
{
  "success": true,
  "message": "Webhook run completed with status \"success\"",
  "data": {
    "execution": {
      "runId": "675...",
      "workflowId": "674...",
      "status": "success",
      "conditionResult": true,
      "durationMs": 14
    }
  }
}
```

### `GET /api/runs`
- **Auth:** `Authorization: Bearer <token>`
- **Query Parameters:** `workflowId`, `status` (`all` | `pending` | `running` | `success` | `failed`), `page` (default `1`), `limit` (default `15`).
- **Response (`200`):** `{ items, pagination }` (omits heavy `executionLog` and `triggerData` for list performance).

### `GET /api/runs/:id`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ run }` including full `triggerData` and `executionLog`.

### `POST /api/runs/:id/retry`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`201`):** Re-executes the workflow using the original `triggerData` (`triggerSource: "retry"`) and returns `{ run }`.

---

## 5. Dashboard & Workspace Data

### `GET /api/dashboard/summary`
- **Auth:** `Authorization: Bearer <token>`
- **Query Parameters:** `days` (`1`–`30`, default `7`)
- **Response (`200`):** `{ metrics, dailyTrends, recentActivity }` aggregated from MongoDB.

### `GET /api/workspace/records`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ items }` of `AutomationRecord` documents created by `createRecord` actions.

### `GET /api/workspace/notifications`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ items }` of `Notification` documents created by `notification` actions.

### `PATCH /api/workspace/notifications/:id/read`
- **Auth:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ notification }` marked as `isRead: true`.

---

## Postman Collection
A ready-to-import collection is available at [postman/FlowForge.postman_collection.json](postman/FlowForge.postman_collection.json).
