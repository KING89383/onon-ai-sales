# Gmail connection

ONON connects to one explicitly authorised Gmail mailbox for local customer-support workflows. It can read the latest inbox messages and send a message only after the user reviews and confirms it in the app.

## Google Cloud setup

1. Open the Google Cloud project that owns the Gmail OAuth Web client.
2. In Google Auth Platform, add the Gmail account as a test user if the app is in Testing.
3. Enable the Gmail API.
4. Use the existing OAuth 2.0 Web application client.
5. Set the authorised redirect URI to:
   `http://localhost:3000/api/gmail/callback`
6. Keep the OAuth client ID and client secret private. Never paste the secret into ChatGPT or commit it to Git.

## Local environment

The ignored `.env.local` file contains the local encryption key. It also needs:

```dotenv
GOOGLE_CLIENT_ID=your-web-client-id
GOOGLE_CLIENT_SECRET=your-web-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/gmail/callback
```

Do not replace `ONON_TOKEN_ENCRYPTION_KEY`. Restart the Next.js development server after changing environment values.

## Permissions and connection

The app requests Gmail read and send scopes. Google consent must be completed by the mailbox owner. Confirm the account shown on Google's consent screen before approving.

OAuth tokens are encrypted with AES-256-GCM and stored in the ignored `.data/` folder with restrictive file permissions. Gmail API routes reject non-local hosts. Disconnect removes the local encrypted token file.

## Current behaviour

- Inbox loading is manual and returns up to 20 recent inbox messages.
- The app reads message headers and the text body (up to 12,000 characters per message). It does not download attachments.
- Selecting an email loads its full text into the reply assistant, fills the reply recipient and subject, and matches the sender to a saved lead when the email address matches.
- The local AI can draft a reply using the selected lead and saved conversation context. Customer email text is treated as untrusted input.
- Sending requires reviewing the recipient, subject and full message, then confirming the send action.
- No bulk sending, background auto-replies, automatic follow-ups, attachment handling or payment processing is enabled.
- Messages are not automatically marked read, archived, deleted or labelled.
- The inbox and conversation notes are local to the browser; this is not a shared customer-support system.

For real customer work, verify the sender, business facts, scope, price and commitments before sending. Customer agreements and payment arrangements require appropriate adult oversight.
