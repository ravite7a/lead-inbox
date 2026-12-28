# LeadInbox — Business & Product Description

Source of truth: `LeadInbox_business_model_and_PRD.docx` (Dec 28, 2026).
Note: the PRD's validation gate (no new product code until 3 of 10 designers
prepay $49 by Jan 22, 2027) was explicitly overridden by the owner on
Dec 28, 2026, who chose to rebuild v1 now. The gate's risk stands: the bet
below is unproven until designers actually pay.

## One line
LeadInbox helps freelance web designers prove their clients' websites bring
in work: every website inquiry goes straight to the business owner,
unanswered leads get chased, and each client gets a monthly report under
the designer's brand. Positioning: "Show every client what their website
brought in, and never let a lead go unanswered."

## Customer & niche
- Pays: US freelancers / small web agencies with 5–40 clients on monthly
  care plans ($50–150/site/month published range). LeadInbox protects that
  care-plan income and gives a reason to charge more.
- Benefits: the business owner (every inquiry by text/email, nudged if
  missed) and the visitor (faster reply). Visitors never see LeadInbox.
- First niche: home-service clients (plumbers, HVAC, roofers, electricians).
  Healthcare, legal, finance and children's services are excluded.

## Pricing (plans differ only by size)
| Plan | Price | Clients | Text segments |
|---|---|---|---|
| Solo | $39/mo | 5 | 500 |
| Studio | $79/mo | 15 | 1,500 |
| Agency | $149/mo | 40 | 4,000 |

All plans: email alerts, escalation, branded reports, spam filtering.
Texts exhausted -> email continues, no surprise overage bills. No free plan;
14-day trial covering one client. Founding pilot: $49 prepaid, up to 5
clients, 60 days from first site live, full refund on request.
Estimated contribution margin 67–78% before support/acquisition (PRD
assumptions: 20 leads/client/month, 4 text segments/lead, Twilio US rates).
Revenue scenarios in the PRD are scenarios, not forecasts.

## Product v1 — three jobs only
1. **Deliver every lead** (R2–R5): existing HTML/Webflow/WordPress forms
   post to a unique address; success shown only after storage; spam held
   for review, never dropped; owner gets email + opted-in text within
   60 seconds; private no-login lead page with Call/Email/Contacted/
   Won/Lost/Junk, undoable, opening changes nothing.
2. **Chase unanswered leads** (R6): business-hours escalation — alert at 0,
   remind owner +15m, backup contact +30m, email agency +60m. Any action
   stops reminders. After hours: email at once, texts wait for opening
   unless owner opts in.
3. **Report the result** (R7): branded monthly page + PDF — genuine leads
   vs last month, median time to first action, won/lost/open/never-opened,
   spam blocked, agency note. Draft first business day; agency reviews
   before sending; totals match the lead list exactly. Wording: "marked
   as won by your team" — never implies verified sales.

Plus R1 client setup (excluded industries can't be added; no live alerts
until a test lead succeeds), R8 agency dashboard (clients by unanswered
leads, search/filters/CSV with formula-injection protection), R9 export/
delete lead or client (gone from app at once, backups within 35 days).
R10 billing (hosted Stripe, trial/upgrade/cancel, 14-day grace, leads
still stored) is required before public launch.

Out of scope v1: texting/calling visitors, call tracking, chat, CRM,
calendars, AI replies, **hot-lead scoring** (alert on all genuine leads —
a wrong label could hide a real job), form builder, uploads, payment
forms, native apps, excluded industries.

## Architecture
Amplify/Cognito (MFA required)/Lambda/DynamoDB foundation, plus (TODO,
not yet wired): SQS + DLQ between storage and alerts, SES email, Twilio
SMS (A2P 10DLC, per-recipient consent, STOP, daily cap), EventBridge
Scheduler escalation, monthly report job, private lead pages, Stripe.
Records: Agency, Client, Form, Lead, LeadEvent, MonthlyTotals — pooled
tables, tenantId server-stamped, owner isolation, tenant/client/form
indexes. Retention: leads/events 365d, held spam 30d, totals counts-only
for life of account; reads hide expired rows (TTL can run late).

## Market honesty
No feature is new. Closest threat InstaChime ($29–79, Agency $199) already
does fast alerts/escalation; WhatConverts/GoHighLevel/Basin/Web3Forms cover
adjacent ground. The opening is a small, cheap package around the care-plan
report + won/lost outcomes. Fast-reply evidence supports direction, not a
promised sales increase — marketing must not claim a revenue lift figure.
Largest risk is acquisition: no warm contacts yet. PRD channels: communities,
individual outreach to designers selling care plans, free report template,
later search. Budget before revenue capped at $1,800 in the PRD.

## Success measures (pilot targets)
70% of active clients get a sent report with ≥1 recorded outcome; 60%
outcome rate within 14 days; median first action <30 business minutes;
99% alerts handed to provider <60s; setup <10 min; zero lost submissions.
"First action" = a tap, not proof a call happened; reports say so.

## Current state (honest)
Frontend demo + backend schema/auth/submit-validation rebuilt to this PRD.
Not deployed; persistence, queue, alerts, escalation, lead page, reports
and billing are documented TODOs, not working integrations. No customers,
no revenue, validation gate overridden — payment proof still outstanding.
