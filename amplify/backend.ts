import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { submitFunction } from './functions/submit/resource';

// LeadInbox v1 backend (PRD Dec 28, 2026).
// Wired today: Cognito (MFA required), AppSync/DynamoDB data model,
// submit Lambda validation/spam-holding logic.
// NOT wired yet — honest TODOs, do not fake these integrations:
// - API Gateway route POST /submit/{publicKey} -> submitFunction, and
//   persistence (store lead BEFORE returning success to the visitor, R2).
// - SQS queue + dead-letter queue between storage and alerts, so an
//   email/SMS outage cannot lose a lead; DLQ alerts the founder.
// - SES email alerts + Twilio SMS alerts (A2P 10DLC registration, consent,
//   STOP handling, daily text cap). Pilot may start email-only.
// - EventBridge Scheduler escalation: +15m owner reminder, +30m backup,
//   +60m agency email, counting client business hours; each step rechecks
//   lead status; any owner action cancels pending reminders (R6).
// - Monthly report job: totals from LeadEvents, branded page + PDF,
//   draft on first business day, agency reviews before sending (R7).
// - Private lead-page endpoint: hashed token lookup, one lead, 30-day
//   expiry, revocable, status changes undoable (R5).
// - Stripe hosted checkout (R10, before public launch): $39/$79/$149,
//   14-day trial, 14-day payment grace with leads still stored.
defineBackend({ auth, data, submitFunction });
