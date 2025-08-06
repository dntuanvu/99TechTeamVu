# Scoreboard Module – API Service Specification

## Overview

This module maintains a top-10 scoreboard that updates live when users complete actions that increase their scores.  
The system prevents unauthorized score inflation using authentication, one-time action tokens, and server-side control of score deltas.

---

## Table of Contents
1. [Architecture Overview](#architecture-overview)  
2. [Data Model](#data-model)  
3. [API Contract](#api-contract)  
4. [Live Updates](#live-updates)  
5. [Security & Abuse Prevention](#security--abuse-prevention)  
6. [Consistency, Caching & Performance](#consistency-caching--performance)  
7. [Observability](#observability)  
8. [Acceptance Criteria & Test Cases](#acceptance-criteria--test-cases)  
9. [Future Improvements](#future-improvements)  
10. [Diagrams](#diagrams)

---

## Architecture Overview

- **Core Service:** ExpressJS + TypeScript REST API.
- **Auth:** JWT (first-party identity provider).  
- **Persistence:** PostgreSQL (source of truth).  
- **Cache / Ranking:** Redis **Sorted Set** for leaderboard and rank queries.  
- **Live updates:** WebSocket (or SSE) gateway; publish via Redis Pub/Sub.  
- **Anti-abuse:** One-time **Action Token** (nonce) + server-side score mapping + rate limits.

**High-level flow:**
1. Client authenticates (JWT).
2. Client prepares an action → receives a short-lived action token.
3. Client completes the action → calls complete endpoint with the token.
4. Server validates token, updates DB + Redis atomically, publishes event.
5. Connected clients receive updated scores via WS/SSE.

---

## Data Model

### PostgreSQL
```sql
CREATE TABLE user_scores (
  user_id      uuid PRIMARY KEY REFERENCES users(id),
  score        bigint NOT NULL DEFAULT 0,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE action_tokens (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL,
  action_type  text NOT NULL,
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id)
);

CREATE INDEX idx_action_tokens_userid ON action_tokens(user_id);
CREATE INDEX idx_action_tokens_exp ON action_tokens(expires_at);

CREATE TABLE score_events (
  id           bigserial PRIMARY KEY,
  user_id      uuid NOT NULL,
  action_type  text NOT NULL,
  delta        int  NOT NULL,
  score_after  bigint NOT NULL,
  action_token uuid NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

## Redis
leaderboard:global → ZSET (score, user_id)

user:score:{userId} → cached score

Pub/Sub channel: leaderboard.events → { userId, delta, scoreAfter, ts }

## API Contract
Base path: /api/v1
Auth: All endpoints (except health) require Authorization: Bearer <JWT>.

1) Prepare Action
POST /actions/:actionType/prepare

Response:

```json
{
  "actionToken": "uuid",
  "actionType": "QUIZ_COMPLETED",
  "expiresAt": "2025-08-06T03:30:00.000Z",
  "ttlSeconds": 120
}
```

2) Complete Action
POST /actions/:actionType/complete

Body:

```json
{ "actionToken": "uuid" }
```
Response:

```json
{
  "userId": "uuid",
  "actionType": "QUIZ_COMPLETED",
  "delta": 10,
  "scoreAfter": 245,
  "rankAfter": 7,
  "updatedAt": "2025-08-06T03:29:03.123Z"
}
```

3) Get My Score
GET /me/score

Response:

```json
{ "userId": "uuid", "score": 245, "rank": 7, "updatedAt": "..." }
```

4) Get Leaderboard
GET /leaderboard?limit=10

Response:

```json
{
  "data": [
    { "userId":"u1", "displayName":"Alice", "score":420, "rank":1 },
    { "userId":"u2", "displayName":"Bob",   "score":400, "rank":2 }
  ],
  "limit": 10,
  "generatedAt": "2025-08-06T03:29:03.123Z"
}
```

5) Live Updates
WebSocket: GET /ws → emits { type:"leaderboard.update", payload:{ ... } }

SSE: GET /leaderboard/stream → emits text/event-stream

6) Health
GET /health → { "ok": true }

## Live Updates
- On complete action:
- Update Postgres (transaction).
- Update Redis ZSET.
- Publish to leaderboard.events.
- WS/SSE broadcasts to clients.

## Security & Abuse Prevention
- JWT Auth for all endpoints.
- One-Time Action Token (short TTL, bound to user + action).
- Server-controlled delta (client cannot send score).
- Rate limiting per user/IP.
- Anomaly detection on spikes.
- Audit trail in score_events.
- HTTPS only, HSTS at edge.
- Least privilege DB/Redis roles.
- Strict validation for inputs.

## Consistency, Caching & Performance
- Writes: Postgres (source of truth) → Redis update → publish event.
- Reads: Leaderboard from Redis; cache warmers on startup.
- Ranking: ZREVRANGE & ZREVRANK.
- Performance targets:
- Reads: p95 < 30ms
- Completes: p95 < 150ms

## Observability
- Logs: JSON with req ID, user ID, action type.
- Metrics: Prometheus counters/histograms for completes, latency, errors.
- Tracing: OpenTelemetry.
- Alerts: Error rate > 1%, latency breach.

## Acceptance Criteria & Test Cases
- Token issue → complete → score increments, idempotent on retry.
- Expired token → 400; no score change.
- Rate limit → 429.
- Leaderboard shows updated ranks.
- WS/SSE clients receive updates < 1s.
- Simultaneous completes handled without double increment.

### Future Improvements
- Segmented leaderboards by region/time window.
- Outbox/Kafka for guaranteed delivery.
- Fraud scoring & device fingerprinting.
- Feature flags for action types/deltas.
- Admin APIs with approval workflow.

### Diagram


### Additional Implementation Notes
- Idempotency: Second complete with same token returns original result without increment.
- Transactional: Validate token → upsert score → mark used → audit log. Commit before Redis update.
- Rank calc: rankAfter = ZREVRANK(...) + 1.
- Allowed actions & deltas: Config-driven, server-side only.