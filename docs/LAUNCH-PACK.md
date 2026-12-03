# ONON AI Sales — launch pack

## Status (3 December 2026)

This is an early-stage, local-first website-service experiment. The local dashboard, Ollama model, Website Studio, fictional demo and Gmail connection have been implemented. A test email to the same connected account was sent successfully.

Not yet true: ONON is not a registered or established agency, has no paying customers, has not published a customer website, has not sent any sales outreach and has not collected customer payments. The Atelier Café page is fictional.

## Public offer page

Open `/offer` for the public-facing service concept. It presents a proposed pilot package from €199. This is a draft commercial offer only; it is not a binding quote. Confirm the final scope, price, tax treatment, timeline, payment arrangements and customer terms before presenting it as an actual offer.

## Proposed pilot scope

- One responsive landing page with 4–5 sections.
- Business name, verified contact details and content supplied or approved by the customer.
- Services/products overview, about section and contact action.
- Basic page title and meta description.
- One review round.
- Preview and handover instructions.

Explicit exclusions unless separately agreed: e-commerce, online booking, payment processing, customer accounts, custom backend, photography, logo design, paid advertising, domain purchase, paid hosting and ongoing maintenance. Never promise search rankings or specific business results.

## First-customer research

Start with independent, owner-operated businesses where the website gap is verified manually. Prioritise:
1. No standalone website after a manual search.
2. A social profile or directory listing is the only web presence.
3. Public contact details are available from the business itself.
4. The business has a clear service menu or product range that would benefit from a simple page.
5. The business appears active and has a clear local customer base.

A missing website field in OpenStreetMap or a lead database is only a research signal. It does not prove that the business has no website. Check the business name, maps listing, social pages and search results before recording the gap. Do not invent emails or scrape private contact details.

## Outreach standards

- Use individually researched, relevant messages only.
- Follow applicable Belgian/EU privacy and electronic-marketing rules; confirm the lawful basis and channel before outreach.
- Identify the sender honestly, explain why the business is being contacted, and provide a simple way to say no / stop further contact.
- Keep a do-not-contact list and honour objections immediately.
- No bulk campaigns, purchased contact lists, deceptive subject lines or fabricated website critiques.
- Do not use a business logo, photographs, copy or brand assets in a public demo without permission.
- No email is sent automatically by the local app. The connected Gmail flow requires a human to review and confirm the recipient, subject and message.

## Customer workflow

1. Research the business and record sources and date checked.
2. Ask whether a website improvement is relevant; do not imply an existing relationship.
3. If interested, prepare a written scope and quote.
4. Confirm ownership/permissions for text, images, logo and contact details.
5. Build a draft using the Website Studio.
6. Fact-check all claims, links, opening hours, prices and contact details.
7. Test mobile and desktop, keyboard access, contrast, forms and links.
8. Obtain customer approval before publishing.
9. Confirm payment and handover according to the agreed terms.
10. Ask for feedback and permission before using the work as a portfolio example.

## Delivery QA checklist

- [ ] Correct business name, spelling and language.
- [ ] Every claim and service has been confirmed by the customer.
- [ ] Address, phone, email and opening hours verified.
- [ ] All buttons and links work.
- [ ] Contact method works and reaches the right recipient.
- [ ] Mobile layout checked at narrow and wide widths.
- [ ] Desktop layout checked.
- [ ] Images are licensed or supplied with permission.
- [ ] Page title and description are accurate.
- [ ] No placeholder text, fictional data or demo labels remain.
- [ ] Customer has approved the final preview in writing.
- [ ] Handover details and access are agreed.

## Pricing notes

The page currently says “From €199 — proposed introductory price.” Treat this as a test price, not a confirmed market rate or guaranteed earnings. A final quote depends on actual effort, requirements, revisions, hosting/domain costs and applicable taxes. Do not take deposits or accept payment until the responsible adult has confirmed the business/payment setup and written terms.

## Current technical limitations

- CRM and website projects are stored in browser localStorage on this Mac; no cloud sync or user accounts.
- Gmail integration is local-only and restricted to localhost.
- Gmail inbox loading is user-triggered. No background polling or automatic replies.
- Gmail sends one message only after the send button and browser confirmation; no bulk sender.
- Website drafts are generated locally with Qwen via Ollama and require manual fact-checking.
- No production hosting/deployment, custom domain, payment processing, invoicing, contracts or customer portal is configured.
- The current project has no configured Git remote, so there is no remote repository deployment path.
- Public marketing page is a local route until hosting and domain are configured.

## Human tasks before a real commercial launch

A responsible adult must supervise business registration/eligibility, contracts, tax/VAT questions, payment-provider setup, invoices, privacy compliance, customer permissions and commercial commitments. The exact applicable requirements should be checked with an appropriate Belgian business counter or qualified adviser.

## Initial research queue

A 30-row research-only CSV has been created at `data/first-prospect-research.csv` for the 1070 Anderlecht area. It contains public OpenStreetMap business names, categories and map links where available. The file intentionally contains no guessed emails or private contact data. “No website listed” means only that OSM did not contain a website field; it is not proof that the business has no website. Manually verify the business is active, check its real website and public contact route, and record the evidence before any outreach. Nobody on this list has been contacted.
