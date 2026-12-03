# ONON AI Sales — Cloud deployment plan

## Current state

The application is still a local-first Next.js app. This repository has no Git remote and is not linked to a cloud deployment. The CRM, inbox history, campaign queue and Website Studio archive/latest draft remain in browser localStorage unless Supabase is configured; the dashboard and Studio now back these up to the shared cloud workspace when it is available. Gmail OAuth tokens use the encrypted local `.data/` file in local development and encrypted Supabase storage in production.

The AI routes now use a provider-neutral adapter:
- Local development defaults to Ollama at `127.0.0.1:11434`. Production defaults to the cloud-compatible provider and requires a configured API key/model; it never tries to call localhost.
- A cloud deployment can use an OpenAI-compatible provider by setting `AI_PROVIDER=openai-compatible`, `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL`.
- Provider secrets must be set in the hosting provider's encrypted environment-variable store, never committed to Git or pasted into chat.

## Implemented cloud foundations

- Production request gate in `src/proxy.ts`; production requests require a signed, HTTP-only, 12-hour session. `/demo` remains public.
- Password login/logout endpoints and `/login` + `/setup` pages. Configure `ONON_ADMIN_PASSWORD` and a 32+ character `ONON_SESSION_SECRET` in the host.
- Server-only Supabase REST adapter and `/api/cloud-state` backup/sync endpoint. The browser sync merges local and remote records without deleting the local copy.
- Gmail OAuth tokens are encrypted with AES-256-GCM and stored in Supabase when cloud database settings are present; local development retains the encrypted file store.
- Gmail callback uses the configured redirect URI, so it can be switched to the production HTTPS domain after Google OAuth is updated.

## Target architecture

The active runtime needs `supabase/migrations/0002_cloud_runtime.sql` for server-only workspace backups and encrypted Gmail token storage. `0001_cloud_core.sql` is a future multi-user schema draft and is not yet wired into the current password-only workspace. Neither migration has been applied or tested against a live Supabase project.


- **Web app:** Next.js hosted on a commercial-use-appropriate platform.
- **Identity:** authenticated owner/staff accounts; private CRM routes must not be public.
- **Database:** managed Postgres for leads, contacts, consent evidence, conversations, campaigns, website projects and audit events.
- **AI:** provider adapter in `src/lib/ai-provider.ts`; start with a capped cloud model and switch providers through environment variables.
- **Background jobs:** a durable queue/worker for scheduled tasks. Do not rely on an in-memory timer or a serverless request staying alive.
- **Email:** per-mailbox OAuth tokens stored encrypted in the database, with strict owner-level access controls. Gmail OAuth redirect URI must use the final HTTPS domain.
- **Files:** object storage for generated website exports and uploaded customer assets.
- **Monitoring:** error reporting, job history, delivery logs and spend limits.

## Required work before a public cloud launch

1. Configure and test production authentication. Add stronger identity/multi-user support before inviting additional staff.
2. Create the managed database, apply `0002_cloud_runtime.sql`, configure the service-role key and workspace ID, then verify the automatic localStorage-to-cloud backup on a test account. Keep `0001_cloud_core.sql` for a later multi-user migration only. Do not delete the local copy until the cloud copy is verified.
3. Verify cloud Gmail token storage. Add the final HTTPS callback URL in Google Cloud and reconnect Gmail. Set `GMAIL_SEND_ENABLED=true` only after a successful controlled test and provider-policy review.
4. Add durable job scheduling and idempotency for any permitted background tasks.
5. Add rate limits, CSRF/origin protection where relevant, audit logs, opt-out suppression and eligibility checks before any campaign send.
6. Add customer-data retention, export and deletion workflows.
7. Set provider spend caps and usage alerts. Do not enable automatic paid usage without an explicit budget.
8. Add automated tests for auth boundaries, tenant isolation, consent checks, opt-outs, email provider errors and database outages.
9. Connect a Git repository and configure deployment environments. Use a plan whose terms allow the intended commercial use.

## Safe initial rollout

- Deploy a password-protected preview with synthetic data only.
- Keep prospect discovery and AI drafts in test mode.
- Do not connect real customer mailboxes or send real marketing campaigns until authentication, database persistence, consent tracking, opt-out suppression and mailbox token storage have been verified.
- Keep contracts, final prices, payments and binding customer commitments outside autonomous execution.

## Environment variables

See `.env.example`. Local Ollama remains the default. Cloud AI settings are optional until a provider and budget are chosen. Never commit `.env.local`, OAuth secrets, database URLs, API keys or encrypted token files.

## Current limitations

This plan is not a deployment. No cloud database, authentication secrets, cloud AI key, production domain or commercial hosting plan has been provisioned. The migrations have not been applied. No background worker or campaign scheduler is deployed. The project is not yet ready to expose publicly.
