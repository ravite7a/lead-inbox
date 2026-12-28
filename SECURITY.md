# Security

LeadInbox stores other businesses' customer enquiries, so security is a
product feature, not an afterthought. Requirements follow the PRD
(Dec 28, 2026). Items marked TODO are not implemented yet — do not claim
them to customers until they are.

## Implemented in code
- **Owner isolation:** pooled DynamoDB tables; every Agency/Client/Form/
  Lead/LeadEvent/MonthlyTotals row carries `tenantId` (agency owner's
  Cognito id), stamped server-side only — from the signed-in session or
  the Form record, never from a browser/public-form request body.
  `allow.owner()` enforces isolation per API request.
- **Tenant indexes:** queries by tenantId/clientId/formId sorted by time
  are partition reads, never scans.
- **Create-only public endpoint:** website forms can create a Lead, never
  read/list. The form public key is public by design; rate limits, origin
  allow-list (TODO enforcement), honeypot and spam holding protect it.
- **Spam held, never dropped:** suspected spam is stored as `held_spam`
  (30-day retention) for agency review/release; genuine leads 365 days.
  Reads must hide rows past `deleteAfter` (DynamoDB TTL can run late).
- **No hot-lead scoring:** every genuine lead alerts (PRD decision).
- **MFA required:** Cognito TOTP MFA is REQUIRED for agency accounts.
- **Input validation:** 32 KB body limit, field allow-list, type checks,
  email validation (`amplify/functions/submit/validate.ts`). Form text is
  untrusted everywhere: pages, email, PDFs, CSV (formula-injection escaped).
- **No PII in logs:** ids/scores only — never form content or private links.
- **Encryption:** HTTPS in transit; DynamoDB encryption at rest.
- **Security headers:** HSTS, CSP, frame denial, etc. (`customHttp.yml`).
- **Secrets:** never in git; Amplify secrets / Secrets Manager only.
- **Dependencies:** Dependabot weekly + `npm audit` in CI.
- **Excluded industries:** healthcare/legal/finance/children's services
  are absent from the Client industry enum and cannot be added.

## Required before pilot/launch (TODO)
- Cross-agency access tests: automated attempts to read/change/export/
  delete another agency's data; any success blocks release.
- Persistence before success response; SQS + DLQ so alert outages lose
  no leads; simulated SES/Twilio outage drill; backup restore drill;
  DynamoDB point-in-time recovery; AWS + Twilio spending alerts.
- Private lead links: long random token, hash stored only, one lead,
  30-day expiry, revocable; opening changes nothing; status undoable.
- SMS: texts only to owners/backup contacts, never visitors; each
  recipient consents personally (wording/time/source stored); STOP honored
  immediately, then email continues; A2P 10DLC registration before pilot.
- Rate limiting backed by DynamoDB/WAF + per-form daily cap and pause
  switch (in-memory limiter is per-Lambda-container today).
- Export/delete end-to-end: deleted data gone from app at once, backups
  within 35 days. STOP/export/deletion tested before launch.
- Legal: US lawyer review of terms, privacy, DPA, text consent. Publish
  sub-processor list; never sell lead data; state plainly: no SOC 2.
  Written incident plan (contacts, access cutoff, customer notification).
- Setup warnings against collecting health/payment/government-ID data;
  agency confirms client sites disclose form-data handling.

## What we do NOT do
- No SOC 2 / ISO 27001. Not for healthcare (HIPAA), legal, finance,
  children's services, or payment-card intake.
- No texting/calling website visitors in v1.

## Reporting a vulnerability
Email the maintainer (add a real security@ address before launch).
Please do not open a public issue for security reports.
