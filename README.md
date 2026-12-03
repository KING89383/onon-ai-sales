# ONON AI Sales

A local-first workspace for researching business prospects, preparing customer conversations and building website drafts.

## Run locally

1. Start Ollama and confirm `qwen3:1.7b` is available (`ollama list`).
2. In this folder, run `npm run dev`.
3. Open http://localhost:3000.

## Main areas

- `/` — local CRM, business discovery, lead pipeline, deal desk and customer inbox.
- `/offer` — public-facing draft of the proposed website-service package.
- `/demo` — fictional Atelier Café website concept; not a real customer.
- `/studio` — local AI website-draft builder and HTML export.

## Current capabilities

- User-triggered business directory lookup using Nominatim and OpenStreetMap/Overpass.
- Local category filters for shops, services, agencies and small-business categories.
- Public listing evidence, map links, website fields and a listing-completeness score. The score is not a buying-intent score.
- Local Ollama research-question generation, outreach drafting, customer-reply drafting and website content generation.
- Browser-local CRM and website project archive.
- Gmail OAuth connection for one explicitly authorised mailbox. The app can read up to 20 inbox messages and send one message after the user reviews and confirms it.
- CSV export of CRM leads.

## Important limitations

- CRM and website project data are stored in browser localStorage on this Mac. There is no cloud sync, account system or multi-user access.
- Gmail OAuth tokens are encrypted locally in the ignored `.data/` folder. Gmail routes are restricted to localhost.
- Inbox loading is manual. There are no background auto-replies, bulk campaigns, automatic follow-ups or payment workflows.
- The AI model is small and can make mistakes. Verify every fact, contact detail, claim, price and commitment.
- A missing website field in OpenStreetMap does not prove that a business has no website. Search manually before contacting any business.
- The app does not harvest private contact details. Use public business information only and check applicable privacy and marketing rules before outreach.
- Website drafts are not production-ready until checked and approved. No customer site has been published.
- The app has no production hosting, custom domain, payment processing, invoicing, contracts, customer portal or business registration workflow.
- No Git remote is configured in this local checkout, so no remote repository deployment is connected.

## First website-service experiment

The proposed pilot package is described in `/offer` and `docs/LAUNCH-PACK.md`. The current displayed “From €199” price is a draft test price, not a binding quote or guaranteed income. Confirm scope, price, tax, timeline, permissions and payment arrangements before making an actual offer.

For commercial conversations, agreements, invoices, payment-provider setup, tax questions and publishing a customer website, use appropriate adult oversight. The service is early-stage and has no paying customers yet.

## Initial prospect research

A 30-row, research-only CSV is available at `data/first-prospect-research.csv` for the 1070 Anderlecht area. It is not a verified no-website list and no one has been contacted. Check every business and its own website manually before adding it to a live sales campaign.

## Premium website renderer (V2)

The Website Studio now renders complete responsive one-page sites through `src/lib/website-renderer.ts`. It includes five visual art directions, business-category photo selection, animated scroll reveals, pointer-follow ambient lighting, magnetic CTA buttons, tilt-hover service cards, responsive layouts, reduced-motion support, and a single HTML export matching the live iframe preview. The generated website is still a draft: verify image licensing/appropriateness, all customer facts, contact details, mobile behaviour and accessibility before publishing.


## Cloud-readiness work (in progress)

- AI routes now use `src/lib/ai-provider.ts`: local Ollama remains the default, while an OpenAI-compatible cloud provider can be selected with environment variables.
- `.env.example` documents variable names only; never commit real credentials.
- `supabase/migrations/0001_cloud_core.sql` is a future multi-user schema draft; the current single-owner app does not use it yet.
- `supabase/migrations/0002_cloud_runtime.sql` creates the private cloud workspace backup and encrypted Gmail token tables plus an atomic merge function; it has not been applied to a live database.
- `docs/CLOUD-DEPLOYMENT-ROADMAP.md` records the required authentication, database migration, Gmail token storage, background jobs and security work before production hosting.
- The app is **not deployed**. Production login and cloud sync are implemented but require deployment secrets and a Supabase project. Studio archives are still browser-local. Do not expose the app publicly until the cloud setup checklist is complete.
