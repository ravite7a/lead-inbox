# LeadInbox

Show every client what their website brought in, and never let a lead go
unanswered.

LeadInbox is for US freelancers/small web agencies with 5–40 care-plan
clients (first niche: home services). Every website inquiry goes straight
to the business owner by email/text, unanswered leads are chased
(+15/+30/+60 business minutes), and each client gets a branded monthly
proof-of-value report. Pricing: Solo $39/mo (5 clients), Studio $79
(15), Agency $149 (40); 14-day trial; $49 founding pilot. No free plan,
no hot-lead scoring — every genuine lead alerts.

Source of truth: `LeadInbox_business_model_and_PRD.docx` (Dec 28, 2026).
The PRD validation gate (3 of 10 designers prepay $49 before product code)
was explicitly overridden by the owner on Dec 28, 2026. Payment proof is
still outstanding; see `docs/BUSINESS.md`.

## Stack
- Frontend: React + Vite + TypeScript (demo mode until backend is wired)
- Backend: AWS Amplify Gen 2 (`amplify/`)
  - Auth: Cognito email login, **MFA required** (TOTP)
  - Data: AppSync + DynamoDB — `Agency`, `Client`, `Form`, `Lead`,
    `LeadEvent`, `MonthlyTotals`; pooled tables, server-stamped
    `tenantId`, `allow.owner()` isolation, tenant/client/form indexes
  - Public forms: API-key create-only Lead access via submit Lambda
    (validation, honeypot, rate limits, spam held for review)
- Planned, NOT wired yet: API Gateway submit route + persistence,
  SQS/DLQ, SES email, Twilio SMS, EventBridge escalation, private lead
  pages, monthly report job/PDF, Stripe billing. See TODOs in
  `amplify/backend.ts` — do not present these as working.

## Run locally (demo mode, no AWS needed)
```bash
npm install
npm run dev
```
Demo mode saves data in browser localStorage. No real leads, no alerts.

## Connect AWS Amplify
You need an AWS account (one region; us-east-1 fine) and a small AWS
Budgets alert set before first deploy. Local sandbox:
```bash
npx ampx sandbox
```
Production: push to GitHub, then Amplify console → Create app → GitHub →
repo → `main`. The committed `amplify.yml` deploys the Gen 2 backend
first, then builds the frontend — do not rely on console auto-detection.
Watch the build log for the backend/CloudFormation phase; a green
frontend-only build is not proof the backend deployed. Confirm security
headers from `customHttp.yml`, and confirm no `.env` or
`amplify_outputs.json` was committed. Do not put real customer leads in
until persistence/alerts are wired and tested.

## Build order (PRD R1–R10)
1. Deploy; client setup (R1); form connection (R2); start Twilio A2P
   registration.
2. Spam holding (R3); owner alerts (R4); private lead page (R5).
3. Escalation (R6); agency dashboard (R8).
4. Monthly report (R7); export/deletion (R9).
5. Cross-agency security tests, outage/restore drills, pilot setup.
6. Stripe billing (R10) before public launch.

Launch checklist (PRD): cross-agency tests pass; simulated email/SMS
outage loses no leads; backup restored successfully; STOP/export/delete
tested end to end; legal docs reviewed/published; report totals match
hand counts for three pilot clients; AWS + Twilio spending alerts set.

## Security
See [SECURITY.md](./SECURITY.md). In short: server-stamped tenant
isolation, MFA required, create-only public submit with spam holding,
no PII in logs, retention 365d leads / 30d held spam, excluded
industries cannot be added, no SOC 2 (stated plainly).
Privacy template: `docs/PRIVACY-TEMPLATE.md` (legal review needed).
