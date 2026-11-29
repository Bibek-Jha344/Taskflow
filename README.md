# TaskFlow

TaskFlow is a team task-management portal with a React/TypeScript frontend, a FastAPI API, MySQL persistence, and Docker/Kubernetes deployment examples.

## Start with the mock UI

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The mock workspace opens as the demo administrator (`aarav@taskflow.in`); other addresses sign in as members. Demo team members use Indian names. Use `npm run build` to type-check and create the production bundle.

## Run the full stack locally

From the repository root:

```powershell
docker compose up --build
```

Open `http://localhost:8080`. Sign up normally for a member account. Mailpit is available at `http://localhost:8025` to inspect invitation and password reset emails. Create the first administrator once with the bootstrap secret configured by `INITIAL_ADMIN_TOKEN` and the matching `INITIAL_ADMIN_EMAIL`:

```powershell
$headers = @{ "X-TaskFlow-Bootstrap-Token" = "your-configured-bootstrap-token" }
$body = @{ name = "Bibek Jha"; email = "aarav@taskflow.in"; password = "choose-a-long-password" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:8080/api/v1/auth/bootstrap-admin" -Method Post -Headers $headers -ContentType "application/json" -Body $body
```

The bootstrap endpoint is disabled after an administrator exists. The local Compose configuration uses development-only passwords and disables the Secure cookie flag for plain HTTP; replace the credentials and use HTTPS outside local development.

To run the frontend in mock mode with Vite, set `VITE_USE_MOCKS=true` (the default). The frontend Docker build sets mock mode off and uses the API through the Nginx `/api/` proxy.

## API

The versioned API is served under `/api/v1`:

- `GET /api/v1/health` checks the database connection.
- `POST /api/v1/auth/signup`, `/login`, `/refresh`, `/logout`, `/accept-invite`, and `/password-reset/{request,confirm}` handle accounts and sessions.
- `GET/POST /api/v1/tasks`, `PATCH/DELETE /api/v1/tasks/{id}` manage the signed-in user’s tasks.
- `GET /api/v1/dashboard/summary` returns scoped task counts, project summaries, weekly activity, and recent tasks.
- `GET /api/v1/admin/users`, `POST /api/v1/admin/users/invites`, and `PATCH /api/v1/admin/users/{id}/role` are administrator-only.

Access tokens are short-lived and held in frontend memory. Refresh JWTs are rotated, stored only as a SHA-256 digest server-side, and sent in an HttpOnly, SameSite=Strict cookie. Set `SECRET_KEY` to a unique random value of at least 32 characters. Passwords are bcrypt-hashed. SQLAlchemy ORM statements and strict Pydantic request schemas are used throughout.

Team invitations and password recovery require a configured SMTP server; delivery settings are `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, and `SMTP_USE_TLS`. The Compose stack routes mail to Mailpit. Invitation and password reset tokens are single-use, hashed in the database, and expire after seven days and one hour, respectively.

## Kubernetes

`k8s/taskflow.yaml` includes the MySQL StatefulSet and PVC, application Deployments and Services, probes, ConfigMap, Secret template, NetworkPolicies, and Ingress. Before applying it, replace all `REPLACE_WITH_...` secret values with URL-safe random values, set the host/CORS origin to your domain, provision the `taskflow-tls` TLS secret, build and publish the two application images, and update the image references. The example uses an NGINX Ingress controller and a `taskflow.example.com` host.

The backend runs versioned Alembic migrations before starting. Startup migration is protected by a MySQL advisory lock, so concurrent backend replicas serialize schema upgrades. Review and test new migrations before deploying schema changes. An earlier development database created before migrations needs to be backed up and recreated; do not use `create_all` as a production schema migration strategy.

## Tests

```powershell
cd backend
pip install -r requirements-dev.txt
pytest
```
