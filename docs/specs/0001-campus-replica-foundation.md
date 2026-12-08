# 0001. Campus replica foundation

**Date**: 2026-12-08
**Status**: Proposed

## Summary

UniMesh uses one shared academic data set across three campuses. Each campus runs the same API while MongoDB elects one writable primary and copies committed data to the other members. The first build slice reports measured service readiness and does not pretend academic workflows are complete.

## Context

The four week academic prototype needs a real election and majority write demonstration. Its record types are relational in nature, but the PRD explicitly requires a MongoDB replica set to demonstrate native replication. Local containers share a host, so they cannot establish geographic fault tolerance.

## Options considered

### Three independent campus databases

Offers local write autonomy, but requires custom reconciliation and cannot meet the PRD's single authoritative version rule.

### One database with three voting replicas

MongoDB manages election and replication; the cost is loss of writable service without a majority and greater setup complexity.

### One primary database without replicas

Simple to operate, but cannot demonstrate a real election or survive its only database member failing.

## Decision

**Chosen option**: One MongoDB replica set with three voting data members and three identical stateless campus APIs. A single React portal can target any healthy campus API; the same frontend can later be served at three campus URLs.

## Rationale

The PRD requires observable election and native replication, so a relational database default or independent per campus stores would change the assignment rather than simplify its implementation. The APIs use driver topology discovery instead of manually choosing a primary. The system must explicitly reject academic writes when it cannot confirm a majority.

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Browser | React, TypeScript, Vite, Tailwind CSS | Matches the PRD and allows a small responsive portal. |
| API | Python, FastAPI, Pydantic | Typed REST contracts and validation. |
| Data | MongoDB replica set, PyMongo | Native primary election, replication and transactions. |
| Auth | Argon2id and server checked sessions in secure cookies, design in a separate spec | The PRD requires revocation and object level access checks; do not ship protected endpoints without them. |
| Local runtime | Docker Compose with three API and three database services | Repeatable local demonstration, not geographic resilience. |
| Observability | Structured logs and measured REST polling | Unknown or stale samples stay visibly unknown. |
| Tests | pytest, browser checks, real replica integration tests | Mocks alone do not prove failover. |

The first slice includes only `/api/v1/health/live` and `/api/v1/health/ready`. The former reports process liveness. The latter queries MongoDB through the replica aware client and returns 503 when no primary is selectable. No protected academic data or infrastructure controls are exposed in this slice.

After `docker compose -f infrastructure/compose.yaml up -d --build`, initialize the local set once with `docker compose -f infrastructure/compose.yaml exec -T mongo-a mongosh --quiet /opt/unimesh/init.js`. The bootstrap script is safe to rerun after successful initialization. Run the frontend with `npm --prefix frontend run dev`, then open its printed local URL. API A listens on localhost port 8001; B and C listen on 8002 and 8003. Docker was unavailable during the first build, so these steps are not yet integration tested.

Local Compose uses an isolated development network without database authentication or TLS for initial bootstrap. It is **demo only**, not an implementation of the PRD security baseline. Authentication, encrypted transport, backup, audit and production deployment must be designed and verified before any real data or external access.

## Consequences

**Positive**: One source of truth and a testable path to real failover.

**Negative**: Transactions and quorum depend on correct replica setup. Three containers on one laptop share a failure domain. The initial local Compose environment is insecure and must stay isolated.

## Follow-up

- [ ] Design sessions, roles, campus scopes and auditing before protected endpoints.
- [ ] Enable database authentication and TLS, plus HTTPS at portal and API boundaries.
- [ ] Pin and validate exact runtime and Docker image versions in a clean environment.
- [ ] Implement academic resources with majority writes, version predicates and authorization.
- [ ] Add measured replica telemetry, backup and failure drills on a running Docker host.
