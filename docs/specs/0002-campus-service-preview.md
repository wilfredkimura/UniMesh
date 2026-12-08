# 0002. Campus service preview

**Date**: 2026-12-08
**Status**: In Progress

## Summary

You can see which campus APIs answer a health check and whether each API can reach its database. The preview uses real requests and does not claim to know database member roles, quorum, or physical node state. The protected Network Control Centre remains a separate feature.

## Context

The current page checks only campus A. The PRD requires an honest distributed demonstration, but the administrative replica status endpoint cannot be public before authorization is built. Docker is not installed on the current development machine, so campuses B and C may have no running service.

## Options considered

### Show a simulated three node network

This would look complete but would misrepresent missing services as observed members.

### Poll public API health checks for each campus

This gives a useful, limited view now without exposing privileged database details. It cannot establish quorum or election state.

## Decision

**Chosen option**: Poll each campus API's existing public liveness and readiness routes independently through local development proxy paths. Mark an API unreachable when no HTTP response arrives, and mark database readiness unknown until an API reports it. Retain the current restrained green and paper visual language with a more legible, editorial status board.

## Feature design

**Data model**: No persisted data. Each client observation holds `api` (reachable or unknown), `database` (ready, unavailable, or unknown), and `observedAt` (browser time when requests settle).

**API surface**: `GET /api/v1/health/live` and `GET /api/v1/health/ready` on campus A, B, and C. Vite routes `/campus-a/api`, `/campus-b/api`, `/campus-c/api` to development ports 8001, 8002, 8003. A production build instead uses the configured `VITE_API_A_URL`, `VITE_API_B_URL`, and `VITE_API_C_URL` values; missing URLs show not configured. No privileged cluster endpoint is called.

**Value sourcing**:

| Value | Source |
|---|---|
| Campus identity | Fixed A, B, C IDs from the PRD, with local proxy paths or configured production API URLs. |
| API reachability | HTTP success from that campus's `/health/live`. |
| Database readiness | HTTP success from that campus's `/health/ready`, only when its API responds. |
| Last observation | Browser clock after the two checks settle. |
| Unknown and stale | No response, or observation older than 12 seconds against the browser clock. An unconfigured production URL is marked not configured. |

**Security model**: Health paths contain no node membership, student data, credential, or internal error text. Protected telemetry and academic routes are not linked from this page.

**Acceptance criteria**:

- **AC-1**: The page shows independent measured API and database states for A, B, and C, with an observation time and no fabricated topology or lag.
- **AC-2**: When a campus API is unreachable, it shows unknown, not stopped; when liveness works but readiness fails, the page distinguishes the two.
- **AC-3**: The page remains legible on mobile and desktop, exposes status in text as well as colour, and offers a working refresh control.

## Build plan

1. [x] Add per campus development proxy routes and independent bounded health probes, satisfies **AC-1**, **AC-2**.
2. [x] Build the responsive measured service board and refresh interaction, satisfies **AC-1**, **AC-2**, **AC-3**.
3. [x] Run backend tests, frontend build, and live HTTP checks, satisfies **AC-1**, **AC-2**, **AC-3**. A browser walkthrough remains to be done.

## Consequences

**Positive**: Useful progress can be viewed while the database cluster is absent.

**Negative**: Browser time and proxy reachability are observations, not authoritative network telemetry; this screen cannot prove majority availability.

## Follow-up

- [ ] After authentication exists, build the restricted real replica telemetry endpoint and dashboard from the PRD.
- [ ] Replace development proxy routing with the deployment's campus URLs and secure HTTPS configuration.
