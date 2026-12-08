# UniMesh — Product Requirements Document (PRD)

> **One university, connected campuses.**

| Document control | Value |
|---|---|
| Product | UniMesh Distributed Student Information System |
| Version | 1.0 — proposed baseline |
| Date | 8 December 2026 |
| Status | Draft for group approval |
| Audience | Developers, designers, testers, project supervisor |
| Source | UniMesh_Formatted_Proposal.docx; distributed systems assignment dated 17 September 2026 |
| Delivery | Four-week academic MVP (proposed) |

## 1. Executive summary

UniMesh will allow authorized users at three geographically separated university campuses (A, B and C) to access and maintain a shared set of student records, courses, lecturers, enrolments and examination results. Each campus will operate an application API and a voting database member. The system will use a three-member MongoDB replica set, one elected writable primary, majority-acknowledged writes and optimistic concurrency control.

The flagship feature is a Live Network Control Centre: a visual, evidence-driven dashboard for monitoring node availability, elections, replication lag, conflicts, recovery and performance. The product will prioritize preservation of academic records over accepting writes without a majority. It will demonstrate genuine distributed behaviour, not simply display animated simulated status indicators.

This PRD expands the approved-in-concept proposal into implementation specifications. Detailed endpoints, schemas, thresholds and workflows below are proposed engineering decisions, not claims about an existing implementation or institution. The project uses synthetic data. No results have yet been measured.

## 2. Problem and product objectives

### 2.1 Problem

Independent campus record systems can lead to duplicate student identities, inconsistent grades, delayed information sharing, manual reconciliation and loss of access when a server fails. A purely centralized deployment can introduce a single point of failure. The baseline campus-local spreadsheet/database workflow is hypothetical; no institution-specific survey has been conducted.

### 2.2 Objectives and success criteria

| ID | Objective | MVP success criterion |
|---|---|---|
| G1 | Share academic resources | A student registered at A can be retrieved from B and C under authorized accounts. |
| G2 | Preserve consistency | Exactly one of two conflicting updates using the same record version succeeds. |
| G3 | Survive one node failure | With two voting members healthy and communicating, writes resume after election without loss of majority-acknowledged test writes. |
| G4 | Protect academic data | All protected endpoints enforce role and object-level authorization; unauthorized access tests pass. |
| G5 | Make distribution observable | Dashboard reports real node states, primary identity, lag and timestamped recovery events. |
| G6 | Evaluate performance | Reproducible normal-load, conflict and failure tests produce recorded measurements. |

### 2.3 Product principles

- One authoritative student identity and one authoritative version of each academic record.
- Server-side authorization on every protected operation; never trust browser-supplied roles or campus identifiers.
- Prefer a small working distributed system to an extensive non-distributed portal.
- Treat unknown or stale telemetry as unknown or stale, never as healthy.
- Explicitly distinguish prototype demonstration from production readiness.

## 3. Scope and priorities

**P0** = required for MVP and defence; **P1** = enhancement after P0; **P2** = future work.

| Capability | Priority |
|---|---|
| Login, role/campus authorization, account provisioning | P0 |
| Student directory and unique student identity | P0 |
| Courses, lecturers, assignments and enrolments | P0 |
| Marks entry, approval and publication | P0 |
| Three-node replica set, majority writes and primary election | P0 |
| Version-based conflicts and audit events | P0 |
| Network control centre, polling, actual replica status | P0 |
| Failure/recovery demonstration and backup restore test | P0 |
| Basic performance measurements and event timeline | P0 |
| Historical charts, conflict filters, CSV export of non-sensitive metrics | P1 |
| WebSocket live updates, richer alerting, read-only offline cache | P1/P2; separate security review |
| Multi-region production deployment and automated API routing | P2 |

**Out of scope:** fees, payments, accommodation, attendance, timetabling, messaging, biometrics, native mobile apps, custom consensus algorithms, multi-primary offline writes and real student data in the prototype. Full physical disaster resilience is not demonstrated by three containers on one laptop.

## 4. Users, roles and authorization

| Role | Permitted actions | Restrictions |
|---|---|---|
| Student | View own profile, enrolments and published results | Cannot view other students or draft results; no academic writes |
| Lecturer | View assigned offerings and enrolled students; enter and revise draft marks; submit for approval | Assigned offerings only; cannot approve own marks or publish |
| Registrar | Register students; update authorized campus records; manage enrolments | Home-campus scope; no marks approval or infrastructure control |
| Academic administrator | Manage course catalogue, lecturer profiles and assignments; review, return, approve and publish results | Explicit academic scope; no infrastructure controls by default |
| System administrator | Provision accounts, monitor infrastructure, inspect operational audit data and oversee backups | No implicit authority to view or change grades or student details |

Users may have multiple explicitly assigned roles. Campus scope and offering assignments are checked against authoritative stored records. Cross-campus student record access for staff requires an explicit authorized scope; university-wide catalogue read access is available to authenticated users. Separate demonstration operator permission is required for any optional failure-control endpoint.

### Key user journeys

1. Registrar A signs in, registers a student, receives a unique ID and sees the record available to an authorized registrar at B.
2. Lecturer B opens an assigned course offering, enters a mark and submits it. An academic administrator approves and publishes it. The student sees only the published result.
3. Two authorized staff members open the same version of a student profile. The second conflicting save receives an actionable conflict message.
4. System administrator opens the network centre, observes a primary failure, waits for a real election, verifies service recovery and watches the restored member catch up.

## 5. Functional requirements

### FR-01 — Authentication and account management (P0)

- Provision accounts through an authorized administrator or secure seed script; no unrestricted public registration.
- Sign in with a unique username/email and password; hash passwords with Argon2id.
- Issue short-lived signed access tokens (proposed lifetime: 15 minutes). Use secure HttpOnly, SameSite cookies for browser sessions, CSRF protection on state-changing requests and reauthentication on expiry for MVP. Logout clears session and revokes it server-side.
- Disabled accounts and changed permissions take effect on subsequent protected requests; fail closed when authoritative checks cannot be completed.
- Rate limit login attempts and return generic authentication errors.

**Acceptance:** correct credentials authenticate; incorrect credentials fail; expired/revoked tokens return 401; authenticated but unauthorized actions return 403 or a non-disclosing 404; disabled users cannot continue protected operations.

### FR-02 — Student records (P0)

- Register a student with unique university-wide student number, name, email, home campus, programme and status.
- Generate an immutable internal identifier; enforce student-number uniqueness in the database, not just the UI.
- Search by student number or name, filter by authorized campus/status, paginate results.
- View and update authorized records with a version check; preserve immutable IDs and creation metadata.
- Archive or deactivate instead of hard deleting records with academic history.
- Show a cross-campus student profile only where the requesting account has permission.

**Acceptance:** duplicate registration is rejected with 409; successful updates increment version; invalid data returns 422; unauthorized cross-campus access fails; students cannot read peers' records.

### FR-03 — Course, lecturer and enrolment management (P0)

- Maintain a university-wide course catalogue with unique course codes, titles and credits.
- Maintain lecturer profiles and campus affiliations; assign lecturers to course offerings by campus and academic term.
- Register enrolments for active students and active offerings; reject duplicate enrolments and missing references.
- Allow authorized academic administrators to deactivate courses/offerings without erasing historical records.
- Allow lecturers to see only their assigned offerings and enrolled students.

**Acceptance:** course codes are unique; duplicate enrolments fail; an unassigned lecturer cannot enter marks; historical enrolments remain visible to authorized users after deactivation.

### FR-04 — Examination results (P0)

- Enter a numeric mark from 0 to 100 for an enrolled student and assigned offering; reject out-of-range values.
- Use workflow `DRAFT → SUBMITTED → APPROVED → PUBLISHED`; administrator can return submitted results to DRAFT with a reason.
- Lecturer edits DRAFT only; an authorized academic administrator different from the submitting actor approves; administrator publishes approved results.
- Published marks are immutable in MVP; corrections require a future explicitly authorized, audited workflow rather than direct database editing.
- Students see their own PUBLISHED results only. Do not invent institution-specific grading bands; show marks until grading rules are approved.
- All workflow transitions use atomic state/version predicates and audit records.

**Acceptance:** marks outside 0–100 fail; invalid transitions fail; draft results never appear in a student view; published marks are visible at all authorized campuses; concurrent transitions cannot both succeed on the same version.

### FR-05 — Distributed storage and resource sharing (P0)

- Deploy three voting data-bearing MongoDB members in one replica set, with one elected primary and two secondaries under normal conditions.
- Connect each stateless API using a replica-set-aware driver with all member addresses, not a hardcoded primary address.
- Use majority write concern with journaling, primary reads with majority read concern for authoritative academic operations, and bounded timeouts.
- Replicate data using database-native operation-log replication. Do not implement independent per-campus write databases.
- Track source campus in audit metadata; use globally consistent identifiers and indexes.

**Acceptance:** cross-campus reads return majority-committed records; all three members contain the same test record after catch-up; a minority cannot commit academic writes.

### FR-06 — Concurrent updates and conflict resolution (P0)

- Include `version` on mutable records. Clients submit their observed version using `If-Match` or an equivalent validated field; one convention is used consistently.
- Atomically match the ID, authorization scope and expected version, update fields and increment version in the same write.
- Return 409 for a stale version and provide a permitted latest representation or a link to refetch it. Do not overwrite automatically.
- UI preserves the user's unsaved edit, displays latest record and changed fields, and offers discard or explicit resubmit after review.
- Use transactions where multiple documents must change atomically, including critical academic mutation and its audit event.

**Acceptance:** two simultaneous saves with the same version produce one success and one 409; final version increases once; conflict is recorded without logging sensitive field values.

### FR-07 — Live Network Control Centre (P0)

- Dedicated system administrator route with a three-node topology visualization and timestamped health cards.
- Show database member reachability, replica state, current primary (or none/unknown), majority/write availability, last successful probe, replication lag and API health separately.
- Poll a read-only telemetry endpoint approximately every two seconds; return sample timestamp, per-member observation time and source.
- Report stale samples after six seconds (proposed); stop showing green when data cannot be refreshed. Distinguish unreachable from confirmed stopped; never infer physical connectivity solely from a failed probe.
- Read actual replica-set status with least-privilege monitoring credentials; use database-driver topology information and bounded direct probes when needed. Derive role/election events from observed state changes.
- Display event timeline for node unreachable/restored, primary changed, write availability changed, lag threshold exceeded and conflicts. Deduplicate repeated state events.
- Use `null`/unknown for unavailable measurements. Do not fabricate zero lag or 100% uptime.
- Provide last-known metrics and a clear stale warning if the monitoring API or database is unavailable; operational telemetry may be held in a bounded local buffer until storage returns.

**Acceptance:** stopping a real demo database container changes its observed status; a newly elected primary appears without manual role changes; restored node reports recovery and catch-up; loss of quorum is visible; telemetry loss is shown as unknown/stale.

### FR-08 — Fault tolerance and backup (P0)

- Detect database failure via native heartbeats and application probes. Let MongoDB perform primary election; application must not nominate a primary.
- Continue servicing requests after election when a communicating majority exists; display temporary unavailability during election.
- When majority is lost, reject writes with 503 and provide retry guidance. Do not queue or silently accept uncommitted academic changes.
- Provide alternate campus portal/API URLs for API failures; automatic routing is optional. User sessions should be valid across healthy APIs subject to authoritative checks.
- Restore failed members and observe native catch-up; if operation-log history is insufficient, perform controlled initial sync.
- Create encrypted daily consistent backups outside replica storage and test restoration to an isolated cluster. Document backup access, retention (proposed seven daily copies) and recovery procedure.

**Acceptance:** one failed database member does not prevent eventual majority writes; losing two members blocks writes; restoring a member allows catch-up; isolated restore reproduces verified test records.

### FR-09 — Audit and reporting (P0)

- Record actor ID, campus, action, resource type/ID, timestamp, request ID and outcome for sensitive actions.
- Critical successful mutations and audit entry commit together; conflict/denial logs use a separate operational path when the database is unavailable.
- Never log passwords, tokens, full student profiles or mark payloads in operational telemetry.
- Restrict audit access by role, support time/action filters and pagination, and disallow editing/deleting audit records through normal application APIs.

**Acceptance:** a published result and a failed conflict have traceable events; unauthorized users cannot access audit data; log inspection confirms absence of credentials.

## 6. Non-functional requirements

Targets are proposed acceptance targets for a local academic prototype, not observed results or production SLAs.

| ID | Attribute | Requirement / target | Verification |
|---|---|---|---|
| NFR-01 | Consistency | Zero lost updates in controlled conflicting-write tests; majority acknowledgement for academic writes | Parallel test requests and database inspection |
| NFR-02 | Availability | Recover after one member fails when two remain connected; report actual probe success rate | Stop primary and measure successful probes |
| NFR-03 | Performance | p95 successful API response below 500 ms under baseline local load (10 clients, defined dataset) | Load test |
| NFR-04 | Replication | Normal observed propagation below 2 seconds on healthy secondaries | Timestamped test records |
| NFR-05 | Recovery | Resume sustained successful writes within 30 seconds of primary stop in local tests | Failure injection and timed probes |
| NFR-06 | Scalability | Measure throughput and p95 at 10, 25 and 50 clients; stateless APIs support additional instances | Incremental load test |
| NFR-07 | Security | TLS, least privilege, server-side authorization, secure credential storage | Negative tests and configuration review |
| NFR-08 | Usability | Responsive pages, keyboard navigation, clear errors and status labels not dependent on colour | Manual desktop/mobile and keyboard tests |
| NFR-09 | Maintainability | Modular code, documented configuration, reproducible setup and automated tests | Clean checkout deployment |
| NFR-10 | Observability | Telemetry samples every ~2 seconds while reachable; stale after 6 seconds | Network disruption test |
| NFR-11 | Recoverability | Daily backup target implies up to 24h backup-based RPO; proposed restore target 60 min for demo dataset | Isolated restore drill |

## 7. Architecture and distribution

### 7.1 Selected architecture

Multi-tier client–server architecture with replicated storage. React handles presentation; FastAPI implements business rules and permissions; MongoDB handles replication and elections. Campus APIs are stateless apart from ephemeral telemetry buffers and share authoritative session/authorization data. No central gateway is required for MVP; each campus URL provides an independent entry point.

```mermaid
flowchart TB
  subgraph A[Campus A]
    UA[React portal A] -->|HTTPS| AA[FastAPI A]
    DA[(MongoDB A)]
  end
  subgraph B[Campus B]
    UB[React portal B] -->|HTTPS| AB[FastAPI B]
    DB[(MongoDB B)]
  end
  subgraph C[Campus C]
    UC[React portal C] -->|HTTPS| AC[FastAPI C]
    DC[(MongoDB C)]
  end
  AA --> RS[Replica-set-aware driver connections]
  AB --> RS
  AC --> RS
  RS --> DA
  RS --> DB
  RS --> DC
  DA <-->|TLS replication and heartbeats| DB
  DB <-->|TLS replication and heartbeats| DC
  DC <-->|TLS replication and heartbeats| DA
  DA -.-> BK[(Separate encrypted backup storage)]
```

The driver box is a logical abstraction within each API, not a shared network service. Any member may become primary. Backup runs against an appropriate healthy member using a consistent backup procedure.

### 7.2 Resource distribution

| Resource | Logical ownership | Physical storage | Reason |
|---|---|---|---|
| Students | Home campus | Full replicas A/B/C | Global identity and resilience |
| Courses | Central academic administration | Full replicas A/B/C | Common course definitions |
| Lecturers and offerings | Campus/academic administration | Full replicas A/B/C | Cross-campus teaching and scoped writes |
| Enrolments/results | Offering campus with academic approval | Full replicas A/B/C | Authoritative marks and continuity |
| Users/permissions/sessions | Central governance | Full replicas A/B/C | Shared access policy |
| Audit events | Generated by each campus | Replicated collection | Accountability |
| Monitoring samples | Per API/probe; bounded retention | Local buffer; optional shared persisted aggregates | Monitoring can remain useful during DB disruption |
| Backups | System administrators | Separate protected storage | Recovery from corruption/deletion |

No physical sharding is planned for MVP. Logical campus ownership is not physical partitioning. Replicating all academic data increases confidentiality exposure, so each site requires equivalent security controls. Adding API replicas improves service capacity; adding database replicas does not inherently increase write throughput.

### 7.3 Communications

| Link | Protocol / method | Purpose |
|---|---|---|
| Browser ↔ campus API | HTTPS, JSON REST request/response | Academic operations and dashboard polling |
| API ↔ database members | MongoDB wire protocol over TLS | Reads, writes, transactions, topology discovery |
| Member ↔ member | Native replica-set heartbeat and oplog replication over TLS | Election, synchronization, failure detection |
| Dashboard ↔ monitoring API | HTTPS GET polling every ~2 seconds | Health and event updates |
| Backup job ↔ database/storage | Authenticated encrypted connections | Backup/restore |

```mermaid
sequenceDiagram
 participant B as Campus B API
 participant P as Elected primary (A example)
 participant C as Campus C member
 participant R as Campus B member
 B->>P: Authorized update with expected version
 P->>P: Atomic version check and write
 par Replication
 P->>C: Oplog change available
 and
 P->>R: Oplog change available
 end
 C-->>P: Replication acknowledgement (example)
 P-->>B: Success after majority write concern satisfied
 Note over R: Remaining replica may catch up later
```

The arrows simplify native replication; secondaries fetch oplog changes. A majority acknowledgement does not imply every secondary has applied the change.

### 7.4 Consistency and partitions

- Authoritative reads use primary/majority; use a causally consistent session where read-your-writes across requests is required, or return the committed record and enforce monotonic client refresh. Majority read concern alone does not promise linearizability.
- If a write times out, the outcome may be uncertain. The client must not assume failure or blindly resubmit. Use a unique idempotency/request key for creation and critical transitions, query the operation result or refetch state before retrying.
- During a partition, only a primary with a communicating majority can acknowledge writes. A minority API without access to a majority returns a bounded 503. MVP does not serve stale grades from an offline cache.
- Version predicates protect concurrent edits. Unique indexes protect global identifiers and business uniqueness. Transactions protect multi-document invariants.

```mermaid
flowchart TD
  S[Both campuses read record v5] --> A[Campus A sends update v5]
  S --> B[Campus B sends update v5]
  A --> P{Atomic match ID + version 5}
  B --> P
  P -->|First matching update| C[Commit v6 with majority acknowledgement]
  P -->|No version match| X[409 conflict]
  X --> R[Refetch latest and review]
  R --> N[Explicit retry using current version]
```

### 7.5 Failure-state model

| Condition | Database behaviour | Product behaviour |
|---|---|---|
| All three healthy | Primary + secondaries | Normal operations |
| Secondary fails | Primary remains if majority connected | Degraded banner; continue writes |
| Primary fails | Remaining majority elects eligible primary | Brief 503/retry; resume after election |
| Two members unavailable | No writable majority | Writes unavailable; authoritative reads may also be unavailable |
| Member restored | Rejoins and catches up | Recovering/secondary status; monitor lag |
| Monitoring service unavailable | Cluster state may differ | Unknown/stale telemetry, alternate campus monitoring route |
| Entire demo host fails | All local containers unavailable | Requires separate host deployment and external backup for recovery |

## 8. Data model

All mutable records use UTC timestamps and integer `version` beginning at 1. IDs are immutable UUIDs or MongoDB ObjectIds consistently serialized as strings. `createdAt`, `updatedAt`, `createdBy` and `updatedBy` are generated server-side where applicable. Validate required fields, enum values, string lengths and references at the API layer and enforce indexes/schema validation in storage. Store only necessary personal data.

| Collection | Key fields | Constraints / indexes |
|---|---|---|
| campuses | id, code, name, status | Unique code A/B/C |
| users | id, email, passwordHash, roles, campusScopes, studentId?, lecturerId?, active, version | Unique normalized email; linked profile IDs unique where applicable |
| sessions | id, userId, tokenIdHash, expiresAt, revokedAt | Unique token ID hash; TTL cleanup; explicit expiration check |
| students | id, studentNumber, fullName, email, homeCampusId, programme, status, version | Unique normalized studentNumber; campus/status index |
| courses | id, code, title, credits, active, version | Unique normalized course code |
| lecturers | id, staffNumber, fullName, email, campusId, active, version | Unique staffNumber |
| offerings | id, courseId, campusId, term, section, lecturerIds, active, version | Unique courseId+campusId+term+section |
| enrolments | id, studentId, offeringId, status, version | Unique studentId+offeringId |
| results | id, enrolmentId, mark, state, submittedBy?, approvedBy?, publishedAt?, version | Unique enrolmentId; mark 0–100; indexed state |
| audit_events | id, actorId, originCampusId, action, resourceType, resourceId, outcome, requestId, occurredAt | Index occurredAt, actorId, resourceId; append-only API |
| operation_keys | id, actorId, key, requestHash, resourceId, outcome, expiresAt | Unique actorId+key; retention policy |
| monitoring_events | id, observerCampusId, eventType, nodeId, timestamp, metadata | Indexed timestamp; deduplication key; proposed 30-day retention |

Relationships:

```mermaid
erDiagram
 CAMPUS ||--o{ STUDENT : owns
 CAMPUS ||--o{ LECTURER : employs
 CAMPUS ||--o{ OFFERING : hosts
 COURSE ||--o{ OFFERING : defines
 STUDENT ||--o{ ENROLMENT : has
 OFFERING ||--o{ ENROLMENT : contains
 ENROLMENT ||--o| RESULT : receives
 LECTURER }o--o{ OFFERING : teaches
 USER ||--o{ SESSION : opens
 USER ||--o{ AUDIT_EVENT : generates
```

No real student dataset is required. Seed fictional names, 3 campuses, 5 courses, 6 lecturers, 100 students and representative enrolments/results for demonstration; create a larger deterministic dataset (e.g., 1,000 students) for benchmarks. Never seed production with demonstration passwords.

## 9. API contracts

### 9.1 Conventions

- Base path: `/api/v1`; JSON requests and responses; UTF-8; ISO 8601 UTC timestamps.
- Browser authentication uses secure session cookies containing signed access tokens as specified in FR-01. CSRF tokens are required for mutations. Do not store tokens in localStorage.
- Pagination: `page` (default 1), `limit` (default 20, maximum 100). Apply authorization before filtering/counting/pagination.
- For updates, require `If-Match: "5"` for observed version 5; respond with `ETag: "6"` after successful change. Return 428 when a required precondition is missing and 409 for a stale version under the project convention.
- Use `Idempotency-Key` for creates and critical transitions; scope by actor, method and resource, hash request content, store outcome atomically with the write, reject reuse with different content, and replay the same result only after current authorization is checked.
- Every response has an `X-Request-ID`; correlation IDs must not contain personal data. Never expose stack traces or database connection strings.
- Publish the generated OpenAPI specification from FastAPI; restrict interactive docs to development/admin environments.

### 9.2 Endpoint inventory

| Method | Path | Authorized actor / purpose |
|---|---|---|
| POST | `/auth/login` | Public; authenticate and establish session |
| POST | `/auth/logout` | Authenticated; revoke session |
| GET | `/auth/me` | Authenticated; own user and permitted scope |
| GET, POST | `/users` | System administrator; list/provision accounts |
| PATCH | `/users/{id}` | System administrator; disable or change approved role/scope assignments |
| GET | `/campuses` | Authenticated; campus directory |
| GET, POST | `/students` | Scoped registrar/staff reads; registrar creates |
| GET, PATCH | `/students/{id}` | Own or explicitly authorized read; scoped registrar edits |
| GET | `/students/{id}/enrolments` | Own or scoped academic/registrar access |
| GET | `/students/{id}/results` | Own published results; scoped staff access subject to workflow |
| GET, POST | `/courses` | Authenticated reads; academic administrator creates |
| GET, PATCH | `/courses/{id}` | Authenticated read; academic administrator edits |
| GET, POST | `/lecturers` | Authorized staff reads; academic administrator creates |
| GET, PATCH | `/lecturers/{id}` | Authorized staff read; academic administrator edits |
| GET, POST | `/offerings` | Scoped reads; academic administrator creates |
| GET, PATCH | `/offerings/{id}` | Scoped reads; academic administrator edits assignments/status |
| GET, POST | `/enrolments` | Scoped reads; registrar creates |
| PATCH | `/enrolments/{id}` | Scoped registrar changes status |
| GET, POST | `/results` | Scoped academic reads; assigned lecturer creates draft |
| GET, PATCH | `/results/{id}` | Scoped reads; assigned lecturer edits draft |
| POST | `/results/{id}/submit` | Assigned lecturer; DRAFT → SUBMITTED |
| POST | `/results/{id}/return` | Academic administrator; SUBMITTED → DRAFT |
| POST | `/results/{id}/approve` | Academic administrator; SUBMITTED → APPROVED |
| POST | `/results/{id}/publish` | Academic administrator; APPROVED → PUBLISHED |
| GET | `/audit-events` | System/academic administrators within permitted event scope |
| GET | `/network/status` | System administrator; latest measured status |
| GET | `/network/events` | System administrator; operational timeline |
| GET | `/network/metrics` | System administrator; aggregated performance data |
| GET | `/operations/{key}` | Original actor, current authorization; resolve ambiguous outcomes |
| GET | `/health/live` | Internal/minimal public response; process alive only |
| GET | `/health/ready` | Internal/minimal public response; ability to provide authoritative service |

A generic student listing is not available to ordinary student users. The application must not interpret permission to list results as permission to see all campuses or all result states. Production account administration should also prevent unauthorized role escalation; the MVP may restrict high-privilege assignments to a separately provisioned operator.

### 9.3 Request and response examples

Register a fictional student:

```http
POST /api/v1/students
Content-Type: application/json
Idempotency-Key: demo-registration-001
X-CSRF-Token: <session-bound-token>
```

```json
{
  "studentNumber": "UNI-2026-0001",
  "fullName": "Demo Student One",
  "email": "student001@example.test",
  "homeCampusId": "A",
  "programme": "Information Technology"
}
```

Successful response: HTTP 201; `ETag: "1"`.

```json
{
  "id": "student-demo-001",
  "studentNumber": "UNI-2026-0001",
  "fullName": "Demo Student One",
  "email": "student001@example.test",
  "homeCampusId": "A",
  "programme": "Information Technology",
  "status": "ACTIVE",
  "version": 1
}
```

Versioned profile update:

```http
PATCH /api/v1/students/student-demo-001
If-Match: "1"
Content-Type: application/json
X-CSRF-Token: <session-bound-token>
```

```json
{"email": "student001-updated@example.test"}
```

HTTP 200 with updated representation and `ETag: "2"`. If another authorized campus submits a conflicting update using version 1, return HTTP 409:

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "This record changed since you opened it. Review the latest version before saving.",
    "currentVersion": 2,
    "requestId": "req-demo-002"
  }
}
```

Network status example (illustrative contract, not measured data):

```json
{
  "sampledAt": "2026-12-08T07:00:00Z",
  "observerCampusId": "B",
  "stale": false,
  "primaryNodeId": "mongo-b",
  "writeAvailability": "AVAILABLE",
  "observedReachableMembers": 2,
  "configuredVotingMembers": 3,
  "majorityRequired": 2,
  "nodes": [
    {"id":"mongo-a","campusId":"A","reachability":"UNREACHABLE","role":"UNKNOWN","replicationLagMs":null,"lastSuccessfulProbeAt":"2026-12-08T06:59:56Z"},
    {"id":"mongo-b","campusId":"B","reachability":"REACHABLE","role":"PRIMARY","replicationLagMs":null,"lastSuccessfulProbeAt":"2026-12-08T07:00:00Z"},
    {"id":"mongo-c","campusId":"C","reachability":"REACHABLE","role":"SECONDARY","replicationLagMs":120,"lastSuccessfulProbeAt":"2026-12-08T07:00:00Z"}
  ]
}
```

Write availability must be based on a trustworthy primary/majority observation or bounded test probe; the count of reachable members from a single observer is not sufficient to prove quorum. Return UNKNOWN when evidence is incomplete. Lag is derived from observed member optimes and is not the same metric as end-to-end propagation time.

### 9.4 Error semantics

| HTTP status | Error code examples | Client handling |
|---|---|---|
| 400 | INVALID_REQUEST | Explain malformed input |
| 401 | AUTH_REQUIRED | Request login |
| 403 | FORBIDDEN | No access; hide privileged controls |
| 404 | NOT_FOUND | Show non-disclosing unavailable record message |
| 409 | VERSION_CONFLICT, DUPLICATE, INVALID_TRANSITION | Preserve input and display resolution action |
| 422 | VALIDATION_ERROR | Inline field errors |
| 428 | VERSION_REQUIRED | Refetch before updating |
| 429 | RATE_LIMITED | Respect Retry-After |
| 503 | SERVICE_UNAVAILABLE, WRITE_OUTCOME_UNKNOWN | Show service status; refetch/check operation before retrying uncertain writes |

## 10. UI/UX specification

### 10.1 Navigation and screen inventory

| Screen | Audience | Required content / actions |
|---|---|---|
| Login | All | Credentials, campus context, validation, secure session |
| Role dashboard | All authenticated | Appropriate counts and links, selected campus, service banner |
| Student directory | Registrar/scoped staff | Search, filters, pagination, create/edit, record version |
| Student detail | Student/scoped staff | Profile, enrolments, permitted results, edit action where authorized |
| Courses and offerings | Academic staff | Catalogue, term/campus filters, lecturer assignments |
| Lecturer directory | Authorized academic staff | Staff profiles, assigned courses |
| Enrolment management | Registrar | Student/offerings selection, status, duplicate handling |
| Marks workspace | Lecturer | Assigned offering, enrolled student list, draft marks, submit action |
| Approval queue | Academic administrator | Submitted results, approve/return/publish controls, reason input |
| My results | Student | Own published results and course context |
| Network Control Centre | System administrator | Topology, node cards, quorum/availability, events, metrics |
| Audit viewer | Authorized administrators | Filtered timeline, actor/campus/action metadata |
| User administration | System administrator | Provision/disable accounts, authorized role/scope assignments |

### 10.2 Network Control Centre layout

```text
+-----------------------------------------------------------------------+
| UniMesh / Network Control Centre          Campus B | Refreshed 2s ago  |
+-----------------+-----------------+-----------------+-----------------+
| Members 2 / 3   | Write service   | Current primary | Replication lag |
| Degraded        | Available       | Campus B        | C: 120 ms       |
+-----------------------------------------------------------------------+
|                     CAMPUS A                                          |
|                     Unreachable                                       |
|                     Role unknown                                      |
|                      /       \                                        |
|                     /         \                                       |
|             CAMPUS B -------- CAMPUS C                                |
|             PRIMARY            SECONDARY                              |
|             Reachable          Reachable                              |
+-----------------------------------------------------------------------+
| Node details: observed time | role | API health | DB health | lag     |
+-----------------------------------------------------------------------+
| Operational timeline                | Performance (optional charts) |
| 07:00:00 Campus B observed primary   | p95 API response time          |
| 06:59:58 Primary unavailable         | Requests/sec and recovery      |
+-----------------------------------------------------------------------+
| Demo instructions (only in isolated environment)                      |
+-----------------------------------------------------------------------+
```

Mock data above illustrates the layout only. Use green/red/amber/grey plus text and icons; color alone is insufficient. A node may be reachable with an unhealthy database, or the reverse. Display API and database observations independently.

### 10.3 UI behaviour and error states

- Loading: skeleton or spinner; controls disabled while a mutation is in progress.
- Empty: contextual explanation and appropriate next step; no fabricated counts.
- Authorization failure: explain access restriction without disclosing another user's records.
- Conflict: preserve pending edits, show authorized current data and changed fields, allow user review and explicit resubmit.
- Network error: show last successful update and retry control; never display a successful save until acknowledged.
- Election: show degraded/temporarily unavailable state; polling continues with bounded timeout/backoff.
- Stale dashboard: replace current-status claims with last-known timestamp and uncertainty indicator.
- Responsive design: mobile single-column cards, desktop topology and details; accessible keyboard focus and descriptive labels.

## 11. Security, privacy and operational guardrails

### 11.1 Threat model

| Threat | Required mitigation |
|---|---|
| Credential stuffing or brute force | Argon2id, rate limits, generic errors, secure token handling |
| Broken access control / IDOR | Per-request role, campus, ownership and assignment checks; deny by default |
| Grade manipulation | Workflow restrictions, atomic version/state predicates, separate approval actor, audit |
| Injection and mass assignment | Typed input validation, allowlisted fields, safe query construction; reject client-supplied operators |
| Cross-site scripting / CSRF | Escaped output, CSP, HttpOnly cookies, CSRF protection, restrictive CORS |
| Interception | TLS for browser/API and database links; trusted certificates; no insecure production fallback |
| Secrets leakage | Environment or secret manager; `.env.example` without credentials; no secrets in git/logs |
| Database exposure | Private network, authentication, least-privilege service users, no public DB ports |
| Unauthorized infrastructure control | No arbitrary shell execution, Docker socket exposure or public shutdown API |
| Data leakage from replicas or backups | Restricted hosts, encrypted storage/backups, access logs, synthetic prototype data |
| Data loss and corruption | Majority writes, backups separated from cluster, restore tests |
| Denial of service | Request limits, payload limits, query pagination, timeouts, bounded queues |

### 11.2 Least privilege

Use separate database identities for application writes, read-only monitoring and backup operations; administrative database credentials never belong in the web application. Restrict the backup identity and restore access. Service-to-service connections require authentication. Production use would require a separate assessment of applicable privacy obligations, data retention and institutional policies; this PRD does not claim legal compliance or production accreditation.

### 11.3 Safe failure demonstration

The default demo uses a local, isolated Docker Compose environment with synthetic records. An operator stops or starts an allowlisted database container manually using a documented runbook. An optional P1 UI controller may be built only if it is separate from the academic application, explicitly demo-enabled, restricted to authenticated demo operators, limited to fixed predefined actions and nodes, and audited. Never mount the Docker daemon socket into the public API or execute arbitrary commands based on browser input. Do not deploy failure controls against production systems.

### 11.4 Security release checklist

- [ ] Threat model reviewed; object-level access tests pass for every protected resource.
- [ ] No committed passwords, tokens, keys or real student data.
- [ ] TLS and database authentication enabled; services not publicly exposed unnecessarily.
- [ ] Token expiry, revocation, CSRF and rate limits tested.
- [ ] Privileged account provisioning and audit access reviewed.
- [ ] Dependencies checked for known vulnerabilities; high-risk findings resolved or explicitly blocked from release.
- [ ] Backups encrypted and isolated restore demonstrated.
- [ ] Failure-control mechanism isolated from application and production.

## 12. Observability and performance evaluation

| Metric | Definition | Collection |
|---|---|---|
| API response time | Elapsed time for each request; report p50/p95 for successes and errors separately | Monotonic request timer and load generator |
| Throughput | Successful requests / elapsed seconds | Load runner and API counters |
| Availability | Successful scheduled service probes / total scheduled probes × 100 | Independent read/write probes; report windows and timeouts |
| Network RTT | Time from a probe request to response, including probe overhead | Timestamped per-campus health request |
| Replication lag | Observed primary/secondary applied optime difference, nullable | Native replica status |
| Propagation time | Time from majority acknowledgement until a specific update is observed on a target secondary; zero lower bound if already applied | Timestamped versioned test record, bounded polling |
| Failure recovery time | Time from deliberate primary stop to first of five consecutive successful write probes | Independent test runner and event log |
| Conflict rate | Version conflicts / attempted versioned updates | API counters |
| Consistency violations | Conflicting writes incorrectly accepted for same version, or loss of majority-acknowledged test writes | Test assertions and final database inspection |

Use separate health counters for API reachability, database readiness and write availability. Operational dashboards must label sample window, last updated time, missing data and measurement source. Avoid logging personal data in metrics labels. Keep raw monitoring data bounded and rotate logs.

### Benchmark protocol

1. Document laptop CPU/RAM, OS, Docker resources, dataset size, software versions and network topology.
2. Seed a deterministic synthetic dataset; warm up for 30 seconds; run each load case for 60 seconds (proposed).
3. Use 10, 25 and 50 concurrent clients with a declared workload, e.g. 80% authorized reads and 20% versioned writes on distinct records.
4. Repeat each case at least three times; report median trial results, p95 latency, errors, conflicts and throughput. Do not discard failed requests silently.
5. Run dedicated same-record contention tests, primary shutdown and two-node loss tests separately from baseline.
6. Record recovery time, maximum observed lag, availability and whether acknowledged records survive. Test restored secondary catch-up.
7. Save raw CSV/JSON output, configuration and screenshots as report evidence. Clearly distinguish local container testing from geographically distributed network testing.

## 13. Technology and deployment plan

| Layer | Proposed tool | Responsibility |
|---|---|---|
| Frontend | React, TypeScript, Tailwind CSS | Responsive UI and dashboard |
| Backend | Python, FastAPI, Pydantic | API, domain rules, validation |
| Database | MongoDB, PyMongo driver | Transactions, replica set, election, replication |
| Runtime | Docker Compose | Three API and three database instances |
| Tests | pytest, browser automation, Python load script or equivalent | Unit, integration, end-to-end and benchmark tests |
| Version control | Git / GitHub | Collaboration and review |
| Telemetry | Structured logs and REST polling | Real observed events and metrics |

Exact software versions are intentionally not prescribed here; select compatible supported versions and pin them in lockfiles and Docker image tags before implementation. Verify the chosen driver and database configuration against official documentation. The original proposal selected polling instead of WebSockets for simplicity.

### 13.1 Proposed repository layout

```text
unimesh/
├── README.md
├── docs/
│   ├── PRD.md
│   ├── architecture.md
│   ├── demo-runbook.md
│   └── test-evidence/
├── frontend/
│   └── src/{pages,components,api,auth,types}/
├── backend/
│   ├── app/{api,core,models,services,repositories,monitoring}/
│   └── tests/{unit,integration}/
├── infrastructure/
│   ├── compose.yaml
│   ├── replica-init/
│   ├── backup/
│   └── tls/                 # generated secrets excluded from git
├── scripts/{seed,benchmark,verify}/
├── .env.example
├── .gitignore
└── .github/workflows/
```

### 13.2 Environment and setup requirements

- Three named MongoDB members with persistent volumes and stable, mutually resolvable hostnames. Replica set ID must match across nodes. Configure member authentication and TLS; initialize once using a controlled bootstrap procedure, not on every restart.
- Three API instances using the same code and compatible configuration, distinguished by `CAMPUS_ID`. Each has access to all permitted replica addresses. Browser-facing routes use separate campus URLs/ports behind TLS termination; database ports remain private.
- Required configuration includes replica-set URI, database name, campus identity, signing keys, trusted origins, TLS CA/cert paths, timeouts, monitoring interval and demo-mode flag. Secrets are injected at runtime, not committed.
- Local persistent volumes are separate per database member. Backup location must not share the same failure domain for a meaningful disaster recovery demonstration.
- Seed script is repeatable and refuses to run against non-demo environments. Startup readiness checks database service availability, not merely whether a container is running.
- Development setup instructions must cover prerequisites, certificate generation/trust, replica initiation, indexes, seeding, starting the apps, logging in, testing and safe cleanup. Clean checkout deployment is a release gate.

### 13.3 Example campus configuration

| Node | Campus A | Campus B | Campus C |
|---|---|---|---|
| Application service | api-a | api-b | api-c |
| Database service | mongo-a | mongo-b | mongo-c |
| Suggested local portal port | 8441 | 8442 | 8443 |
| Database role | Elected dynamically | Elected dynamically | Elected dynamically |
| Persistent volume | mongo-a-data | mongo-b-data | mongo-c-data |

These names and ports are proposed local defaults. Production deployment needs independent hosts/networks and secure routing. Three local containers demonstrate logical distribution only.

## 14. Testing and acceptance matrix

| Test ID | Requirement | Scenario | Expected result |
|---|---|---|---|
| T01 | FR-01 | Valid and invalid login, expired/revoked token | Correct session or 401; no credential disclosure |
| T02 | FR-01/02 | Student tries another student's ID; registrar outside scope | Denied with 403/404 |
| T03 | FR-02/05 | Create student at A; read from B and C | Same unique ID and committed data |
| T04 | FR-02 | Concurrent duplicate student registrations | One creation; duplicate rejected |
| T05 | FR-03 | Duplicate course code and duplicate enrolment | Rejected without partial writes |
| T06 | FR-03/04 | Unassigned lecturer attempts marks update | Denied |
| T07 | FR-04 | Negative mark, mark >100, invalid result transition | Rejected |
| T08 | FR-04 | Draft and submitted result accessed by student | Not exposed |
| T09 | FR-04 | Approve/publish using authorized distinct actors | Valid transitions; student sees published mark |
| T10 | FR-06 | Two requests against same record version | One success, one 409, version increments once |
| T11 | FR-06/09 | Force audit transaction failure in test | Academic mutation does not partially commit |
| T12 | FR-05/08 | Stop one secondary | Majority writes continue; degraded status |
| T13 | FR-08 | Stop primary; run independent write probes | Election, eventual write success, no loss of acknowledged writes |
| T14 | FR-08 | Lose two voting members | No successful majority writes; bounded 503 |
| T15 | FR-07/08 | Restart failed member | Observed recovery/catch-up; eventual synchronized version |
| T16 | FR-07 | Block monitoring endpoint / stale samples | Unknown/stale state; no false health claim |
| T17 | FR-08 | Stop API A; switch to B | Authorized access resumes if cluster healthy |
| T18 | FR-08 | Restore backup to isolated cluster | Sampled records, counts and indexes verified |
| T19 | FR-09 | Inspect logs after sensitive operations | Traceable actions, no passwords/tokens |
| T20 | FR-05/06 | Lose response after critical write, retry same key | Outcome resolved without duplicate mutation |
| T21 | NFR-03/06 | Load tests at 10/25/50 clients | Actual latency/throughput/error results recorded |
| T22 | NFR-07 | CSRF, injection, role escalation, secret exposure tests | Denied or safely handled |
| T23 | NFR-08 | Keyboard and mobile UI walkthrough | Accessible core workflows and status labels |
| T24 | NFR-09 | Deploy from clean checkout | Reproducible working three-node setup |
| T25 | FR-07/08 | Disconnect minority node network without stopping process | Unreachable state distinguished from shutdown; minority cannot acknowledge writes |

Use unit tests for permission predicates, validations and result transitions; integration tests against the actual replica set for transactions and elections; end-to-end tests for browser journeys. Mocks may support unit tests but cannot count as evidence of actual replication or failover. Keep all test records synthetic. The supervisor/group should approve target changes and document any missed target, not alter results to pass.

## 15. Delivery plan and ownership

The proposal's four-week plan is retained as a planning estimate, not a promise. Parallelize frontend and backend work around an agreed OpenAPI contract.

| Week | Milestone | Exit criterion |
|---|---|---|
| 1 | Requirements, wireframes, schema, infrastructure skeleton and authentication | Scope approved; replica set starts; login and authorization smoke tests pass |
| 2 | Academic CRUD, enrolment and result workflow; integrate frontend | Cross-campus academic journeys work with majority writes |
| 3 | Version conflicts, audit, network centre and fault tolerance | Real dashboard observations, concurrent update test and primary failover test pass |
| 4 | Security review, load tests, backup restore, report and defence | P0 acceptance evidence, reproducible demo and release checklist complete |

### Suggested workstreams

| Workstream | Responsibility |
|---|---|
| Product / documentation | PRD, requirements traceability, report, presentation |
| Frontend | Academic screens, accessibility, control centre and error states |
| Backend / security | Domain APIs, permissions, validation, transactions and audit |
| Infrastructure / QA | Replica set, TLS, backup, failure drills and benchmark evidence |

Actual assignments depend on group size. One person may own several workstreams. Budget baseline from the proposal: KES 3,000 incremental, comprising KES 1,500 internet, KES 1,000 printing/binding and KES 500 contingency; existing hardware/open-source software assumed available. Cloud hosting and real geographical deployment are not included.

### Definition of done

- [ ] All P0 requirements implemented and linked to test evidence.
- [ ] Code reviewed, tests passing, no unresolved critical security defects.
- [ ] Setup instructions work on a clean environment; configuration and versions pinned.
- [ ] Three campus portals operate against one real three-member replica set.
- [ ] Actual conflict, primary election, majority loss, recovery and backup restore demonstrated.
- [ ] Network centre displays measured data with timestamps, unknown/stale states and no hardcoded success statistics.
- [ ] Performance evaluation includes real results, environment details and limitations.
- [ ] Project report and presentation updated to match the delivered implementation.

## 16. Live defence runbook

**Preconditions:** isolated demo environment, synthetic accounts/records, three healthy voting members, current backup, independent monitoring and an operator with local container-control permissions. Verify the primary dynamically; never assume Campus A remains primary.

1. Open the three campus portals and the control centre in separate windows.
2. Log in using appropriately scoped fictional accounts. Register a test student at A and retrieve the record at B and C.
3. Enter, submit, approve and publish a test mark; show that the student only sees it after publication.
4. Open the same student version in two authorized staff sessions. Save different edits; demonstrate one accepted update and one conflict.
5. Identify the currently elected primary on the dashboard. Start timed read/write probes, then stop that specific demo database container.
6. Observe temporary service disruption and the new primary. Submit a new authorized write once readiness returns; record recovery time.
7. Restore the stopped member. Observe its role and catch-up; verify both versions and acknowledged records survive.
8. Optionally stop two members to demonstrate majority loss and rejected writes; restore them and verify service recovery.
9. Show actual performance evidence and explain that local containers are not proof of geographical resilience.
10. Restore the demo environment to normal. If live infrastructure fails, present previously captured genuine evidence and disclose the limitation; do not substitute fabricated metrics.

## 17. Risks, assumptions and open decisions

| Risk / assumption | Mitigation / decision required |
|---|---|
| Three members share one physical host | Label local limitation; independent hosts for future deployment |
| Unstable WAN or high latency | Majority-write policy; bounded timeouts; measure WAN separately if available |
| Replica lag and concurrent writes | Version checks, primary/majority reads, visible lag and catch-up |
| Sensitive academic data replicated at all campuses | Synthetic MVP data; secure every node; institutional review before real data |
| Complex backup/TLS setup | Early infrastructure milestone; documented restore and certificate trust procedure |
| Scope creep | Protect P0; defer optional features until acceptance tests pass |
| Four-week schedule or budget insufficient | Reprioritize P1/P2; group approval for changes |
| Grading rules, academic terms and campus names not provided | Use marks, configurable term labels and A/B/C until confirmed |
| Cross-campus staff access policy not specified | Explicit campus grants; deny by default until policy approved |
| Exact software versions and hosting undecided | Validate compatibility and pin during week 1 |
| Real student identity/account provisioning not specified | Use controlled synthetic provisioning; no real integrations in MVP |
| Published result corrections needed in practice | Future approved audited correction workflow; no direct mutation in MVP |
| Optional read-only offline mode | Deferred; assess cache confidentiality, stale permissions and result freshness first |

## 18. Assignment traceability

| Assignment deliverable | PRD coverage |
|---|---|
| 1. Problem analysis | Sections 1–4 |
| 2. System requirements | Sections 5–6 |
| 3. Distributed architecture diagram | Section 7.1 |
| 4. Resource distribution | Section 7.2 |
| 5. Communication diagram | Section 7.3 |
| 6. Data consistency | Sections 5 FR-06 and 7.4 |
| 7. Fault tolerance | Sections 5 FR-08, 7.5 and 16 |
| 8. Security design | Sections 4 and 11 |
| 9. Performance evaluation | Sections 6, 12 and 14 |
| 10. Final system design | Sections 7–13 |
| 11. Project report | Existing formatted proposal; update with actual implementation and tests |
| 12. Presentation | Existing presentation outline and Section 16 demo runbook |

## 19. References and design basis

- UniMesh_Formatted_Proposal.docx — group project proposal and design report supplied in this conversation.
- Distributed systems course assignment (17 September 2026) — requirements and expected deliverables supplied by the user.
- MongoDB documentation: [Replication](https://www.mongodb.com/docs/manual/replication/), [Write concern](https://www.mongodb.com/docs/manual/reference/write-concern/), [Atomicity and transactions](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/). Consult for implementation/configuration; links are technical reference pointers, not a claim of live verification in this PRD.
- FastAPI documentation: https://fastapi.tiangolo.com/
- OWASP Application Security Verification Standard: https://owasp.org/www-project-application-security-verification-standard/
- Tanenbaum, A. S., & Van Steen, M. (2007). *Distributed Systems: Principles and Paradigms* (2nd ed.). Pearson Prentice Hall.

## 20. Approval and change control

| Item | Owner / decision | Status |
|---|---|---|
| Product scope and MVP | Group / supervisor | Pending |
| Academic roles and data-access policy | Group / supervisor | Pending |
| Deployment and security baseline | Infrastructure / backend leads | Pending |
| Performance targets | Group / supervisor | Proposed, unmeasured |
| PRD v1.0 | Group | Draft |

Record changes with date, rationale, affected requirement IDs, test impacts and reviewer approval. Do not silently expand privileges or weaken consistency requirements. Update the report, API contract and acceptance matrix whenever approved requirements change.

---

**End of PRD — v1.0**
