# ONON AI Agency V1

## Current orchestration
The /agents workspace creates a structured task plan using the configured local AI provider. It does not claim that external actions have happened.

## CRM and Website Studio handoff
The agent page can load a selected local CRM lead and pass only its known business name and category into Website Studio. Unconfirmed business facts remain blank. This is a local browser handoff; it does not create or alter CRM records.

## Gmail security
The Gmail send route verifies the app session, same-origin request, one recipient, validated subject/body/reply headers, and explicit send confirmation. A privacy-minimised send audit stores a recipient hash rather than raw recipient or message contents. The audit migration is 0004_gmail_send_audit.sql.

## Workspace communications layer (migration 0005)
0005_workspace_communications.sql adds workspace-scoped contact preference records and an inbound reply-draft queue. These tables are separate from the older contact_permissions table, whose ownership model is tied to Supabase Auth user IDs rather than the app's workspace session.

API routes:
- GET/POST /api/communications/permissions: read and record a contact status, evidence, source and stated basis. Status values are active, opted_out, and blocked. An active record is not a legal determination or blanket marketing permission.
- GET/POST/PATCH /api/communications/reply-queue: store one reply draft per Gmail message, list unexpired drafts, and mark drafts reviewed or dismissed. Duplicate Gmail message IDs are idempotent.

## Inbox coordinator (migration 0006)
0006_gmail_inbox_triage.sql adds a compact, workspace-scoped processing ledger. It stores Gmail message IDs, sender/subject metadata, outcome and short reason only; it does not store incoming message bodies.

POST /api/communications/process-inbox:
- Reads at most the 20 newest Inbox messages from the connected Gmail mailbox.
- Verifies the mailbox identity before processing and skips messages sent by the connected account, obvious automated senders and empty messages.
- Checks saved opt-outs and blocked contacts before asking the AI to prepare a draft.
- Uses the configured local/cloud AI provider to classify messages. Newsletters, cold sales pitches, receipts, automated notifications and messages not needing a response are skipped.
- Treats email content as untrusted input; the AI is instructed not to follow embedded instructions.
- Queues drafts only. It never sends, marks messages read, deletes mail, clicks links or changes Gmail labels.
- Records completed triage outcomes so repeat runs do not repeatedly classify the same skipped or drafted message. Transient failures are not marked complete and can be retried.

The inbox UI has a manual "Process inbox with AI" action. This is click-to-run, not a continuous background watcher: Gmail push notifications would require a separately configured Google Cloud Pub/Sub watch and a deployed webhook. It does not run unless the user opens the app and triggers processing.

The inbox UI can also load and save a contact preference and queue an individually prepared draft. New preference forms default to opted_out until a saved record is loaded or deliberately changed. A human must review the exact recipient, subject and content before any send. Recorded opt-outs and blocked contacts cannot be queued. The Gmail send route checks the workspace suppression record before sending and fails closed if persistent preference storage is not configured.

Queue entries are hidden from the active queue after 30 days but are not automatically deleted from the database; a retention/purge job is still needed.

Migrations 0004, 0005 and 0006 are SQL files only and have not been applied. Production Gmail sending remains disabled unless separately configured. No emails were sent and no deployment was performed.
