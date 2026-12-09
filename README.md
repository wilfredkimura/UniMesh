# UniMesh Distributed Student Information System

UniMesh is a distributed student information system designed for three geographically separated university campuses (A, B, and C). It maintains a single authoritative set of academic records while ensuring high availability through a three-member MongoDB replica set.

## System Design
- **Architecture**: Multi-tier client-server with replicated storage.
- **Frontend**: React (TypeScript/Tailwind CSS) portal for records and network monitoring.
- **API**: FastAPI (Python/Pydantic) implementing academic rules and authorization.
- **Storage**: MongoDB replica set with majority-acknowledged writes and optimistic concurrency control.
- **Topology**: Three stateless API instances target a shared replica set, allowing any healthy member to serve as the writable primary.

## Repository Structure
```text
unimesh/
├── README.md               # This file
├── docs/                   # Product and architecture documentation
│   ├── PRD.md              # UniMesh Product Requirements Document
│   ├── specs/              # Implementation build specifications
│   └── ...
├── backend/                # FastAPI application code and tests
│   ├── app/                # API routes, business logic, monitoring
│   └── tests/              # pytest integration and unit tests
├── frontend/               # React portal application
│   ├── src/                # Components, hooks, API communication
│   └── ...
├── infrastructure/         # Deployment definitions
│   ├── compose.yaml        # Local Docker Compose for three nodes
│   └── replica-init/       # Bootstrap script for replica set
└── render.yaml             # Render Blueprint for API/Portal deployment
```

## Getting Started

### Local Development
1. **Requirements**: Python 3.14+, Node.js 20+, Docker/Podman (for cluster).
2. **Setup Cluster**: 
   - Start: `docker compose -f infrastructure/compose.yaml up -d`
   - Initialize: `docker compose -f infrastructure/compose.yaml exec -T mongo-a mongosh --quiet /opt/unimesh/init.js`
3. **Backend API**:
   - `cd backend`
   - `python -m venv .venv`
   - `.venv/Scripts/activate`
   - `pip install -r requirements-dev.txt`
   - `uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload`
4. **Frontend Portal**:
   - `cd frontend`
   - `npm install`
   - `npm run dev`

### Production Prerequisites
Deployment requires a managed MongoDB replica set with authenticated, TLS-enabled connections. The Render configuration provided does not include the database cluster and must be extended with:
- **`MONGODB_URI`**: Authenticated connection string.
- **`FRONTEND_ORIGINS`**: Origin whitelist for API CORS configuration.
- **Deployment**: Apply the `render.yaml` Blueprint or configure the Web Service and Static Site manually.

## Documentation
- Refer to `docs/PRD.md` for product requirements, user journeys, and consistency models.
- Build specifications for implemented features are located in `docs/specs/`.
