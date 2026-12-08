# 0003. Render preview deployment

**Date**: 2026-12-08
**Status**: Proposed

## Summary

You can publish the current preview as a Render static site and a separate Render API service. The three member local database demo does not go on the public internet. Any deployed database must be an independently operated, authenticated MongoDB replica set.

## Context

Render hosts the web API and static assets, but its Blueprint database resources are for PostgreSQL. The UniMesh assignment requires native MongoDB elections. Public demo services must not publish the unauthenticated Compose containers, even with fictional data.

## Options considered

### Publish local Compose services as public Render containers

Keeps the development topology, but does not supply safe persistent MongoDB membership, authentication, or a genuine three campus failure boundary.

### Publish frontend and API with an external MongoDB replica set

Separates the public application from the isolated demo database. This requires a separately managed database and explicit network and TLS configuration.

## Decision

**Chosen option**: `render.yaml` defines one Docker based FastAPI web service and one Vite static site. The web service binds Render's `PORT`; the static site uses a build time `VITE_API_A_URL` for the API base URL. `FRONTEND_ORIGINS` allows only the site's explicit HTTPS origin. `MONGODB_URI` is supplied in Render secrets and should use an authenticated TLS connection to a MongoDB replica set, such as a managed cluster. No database is provisioned by this Blueprint.

`APP_ENV=production` disables interactive API docs and public OpenAPI schema exposure. The static frontend does not contain database credentials.

Render health checking uses `/api/v1/health/live` to prove the process starts. Database readiness is separately available at `/api/v1/health/ready` and remains unavailable when the database is absent. The portal can be deployed without a MongoDB URI as a preview of the UI; it must not claim the academic system is operational. The browser has no MongoDB URI or credentials.

Campus B and C require independently deployed API URLs in `VITE_API_B_URL` and `VITE_API_C_URL` to be monitored. The initial Render deployment hosts only A. Multiple identical API instances alone are not proof of physical campus distribution.

## Consequences

**Positive**: A safe public preview can launch without exposing the demo database or inventing cluster status.

**Negative**: Academic workflows cannot work without a separately managed authenticated database and later authorization work. Static Vite API URLs are embedded at build time and require a site redeploy when changed.

## Follow-up

- [ ] Supply the Render portal origin to `FRONTEND_ORIGINS` and the Render API HTTPS URL to `VITE_API_A_URL`, then redeploy both services.
- [ ] Configure TLS, credentials, backup, network access and a three voting member topology on an external MongoDB deployment before attempting real database tests.
- [ ] Replace the preview with protected academic endpoints only after authorization, audit and security checks pass.
