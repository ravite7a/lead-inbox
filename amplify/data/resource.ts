import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

// LeadInbox v1 data model (PRD Dec 28, 2026; validation gate overridden by owner).
//
// Multi-tenancy: pooled DynamoDB tables, logical isolation.
// - tenantId = the agency owner's Cognito user id, stamped SERVER-SIDE only:
//   dashboard writes take it from the signed-in session; the submit Lambda
//   stamps it from the Form record it looked up. Never trust tenantId (or
//   clientId/agencyId) from a public form submission or browser request body.
// - allow.owner() enforces isolation on every API request, server-side.
//   Cross-agency access tests (read/change/export/delete) are a release gate.
// - Secondary indexes make tenant/client/form queries DynamoDB partition
//   reads sorted by sortAt, never full-table scans.
// - No hot-lead scoring in v1 (PRD): every genuine lead alerts. Spam checks
//   only separate genuine vs held-for-review; held spam is never dropped.
// - Retention: leads/events 365 days, held spam 30 days (deleteAfter).
//   DynamoDB TTL expiry can run late, so every read must also hide rows
//   past deleteAfter. MonthlyTotals holds counts/medians only, no visitor PII.
const schema = a.schema({
  Agency: a
    .model({
      tenantId: a.string().required(), // = owner Cognito id, server-stamped
      sortAt: a.datetime().required(),
      name: a.string().required(),
      brandName: a.string(), // shown on client reports
      logoUrl: a.string(),
      // solo $39/5 clients · studio $79/15 · agency $149/40 (PRD pricing)
      plan: a.enum(['trial', 'founding_pilot', 'solo', 'studio', 'agency']),
      planStatus: a.string().default('trial'), // trial | active | past_due_grace | cancelled
      trialEndsAt: a.datetime(),
      stripeCustomerId: a.string(), // TODO R10: hosted Stripe checkout; never store card data
      clients: a.hasMany('Client', 'agencyId'),
    })
    .secondaryIndexes((index) => [index('tenantId').sortKeys(['sortAt']).queryField('listAgenciesByTenant')])
    .authorization((allow) => [allow.owner()]),

  Client: a
    .model({
      tenantId: a.string().required(),
      sortAt: a.datetime().required(),
      agencyId: a.id(),
      agency: a.belongsTo('Agency', 'agencyId'),
      name: a.string().required(),
      // Excluded industries (healthcare, legal, finance, children's services)
      // are absent from the enum, so they cannot be added (R1). Server-side
      // validation must also reject them if the enum ever widens.
      industry: a.enum([
        'plumbing', 'hvac', 'roofing', 'electrical', 'landscaping',
        'cleaning', 'remodeling', 'pest_control', 'other_home_service', 'other_local_service',
      ]),
      websiteUrl: a.string(),
      logoUrl: a.string(),
      timezone: a.string().required(), // IANA, e.g. America/New_York
      businessHours: a.json(), // per-weekday open/close; escalation counts these hours only
      // Business owner + backup contact (alert recipients, never visitors)
      ownerName: a.string(),
      ownerEmail: a.email(),
      ownerPhone: a.string(),
      backupName: a.string(),
      backupEmail: a.email(),
      backupPhone: a.string(),
      publicPhone: a.string(), // shown to visitor if a submission fails (R2)
      // SMS consent per recipient: { owner: {status, wording, consentedAt, source, optedOutAt}, backup: {...} }
      // Agency cannot consent on a recipient's behalf; STOP honored immediately.
      smsConsent: a.json(),
      smsAfterHoursOptIn: a.boolean().default(false),
      status: a.string().default('setup'), // setup | test_pending | live | paused
      testLeadSucceededAt: a.datetime(), // no live alerts until a test lead succeeds (R1)
      forms: a.hasMany('Form', 'clientId'),
      leads: a.hasMany('Lead', 'clientId'),
    })
    .secondaryIndexes((index) => [
      index('tenantId').sortKeys(['sortAt']).queryField('listClientsByTenant'),
      index('agencyId').sortKeys(['sortAt']).queryField('listClientsByAgency'),
    ])
    .authorization((allow) => [allow.owner()]),

  Form: a
    .model({
      tenantId: a.string().required(),
      sortAt: a.datetime().required(),
      clientId: a.id(),
      client: a.belongsTo('Client', 'clientId'),
      name: a.string().required(),
      publicKey: a.string().required(), // public by design; rate limits + spam checks protect it
      allowedOrigins: a.string().array(), // sites allowed to post to this form
      status: a.string().default('active'), // active | paused (kill switch for bot cost spikes)
      leads: a.hasMany('Lead', 'formId'),
    })
    .secondaryIndexes((index) => [
      index('tenantId').sortKeys(['sortAt']).queryField('listFormsByTenant'),
      index('clientId').sortKeys(['sortAt']).queryField('listFormsByClient'),
      index('publicKey').queryField('getFormByPublicKey'),
    ])
    .authorization((allow) => [allow.owner()]),

  Lead: a
    .model({
      tenantId: a.string().required(), // stamped by submit Lambda from Form record
      sortAt: a.datetime().required(), // received-at; index sort key
      clientId: a.id(),
      client: a.belongsTo('Client', 'clientId'),
      formId: a.id(),
      form: a.belongsTo('Form', 'formId'),
      visitorName: a.string(),
      visitorEmail: a.email(),
      visitorPhone: a.string(),
      message: a.string(),
      payload: a.json(), // allow-listed extra fields only; always untrusted text
      sourceUrl: a.string(),
      // new | contacted | won | lost | junk  (outcome recorded by owner/agency)
      status: a.string().default('new'),
      // genuine | held_spam | released_spam — held, never silently dropped (R3)
      spamStatus: a.string().default('genuine'),
      spamReason: a.string(),
      spamScore: a.integer(), // spam likelihood only; NOT hot-lead scoring (out of scope v1)
      idempotencyKey: a.string(), // duplicate submissions must not duplicate alerts (R4)
      // Private lead page (R5): store hash only; long random token, one lead,
      // 30-day expiry, revocable. Opening the link changes nothing.
      leadLinkTokenHash: a.string(),
      leadLinkExpiresAt: a.datetime(),
      leadLinkRevokedAt: a.datetime(),
      firstActionAt: a.datetime(), // first call-tap/status change, not proof a call happened
      outcomeAt: a.datetime(),
      deleteAfter: a.datetime(), // genuine 365d, held spam 30d; reads must hide expired rows
      events: a.hasMany('LeadEvent', 'leadId'),
    })
    .secondaryIndexes((index) => [
      index('tenantId').sortKeys(['sortAt']).queryField('listLeadsByTenant'),
      index('clientId').sortKeys(['sortAt']).queryField('listLeadsByClient'),
      index('formId').sortKeys(['sortAt']).queryField('listLeadsByForm'),
    ])
    // Agency owner manages leads; public (API key) can only create one.
    // TODO: submit Lambda must override tenantId/clientId/status/spamStatus
    // server-side — public create must not let a poster set them.
    .authorization((allow) => [
      allow.owner(),
      allow.publicApiKey().to(['create']),
    ]),

  LeadEvent: a
    .model({
      tenantId: a.string().required(),
      sortAt: a.datetime().required(),
      leadId: a.id(),
      lead: a.belongsTo('Lead', 'leadId'),
      clientId: a.id(),
      // received | alert_email_sent | alert_sms_sent | alert_failed |
      // reminder_sent | escalated_backup | escalated_agency |
      // lead_page_opened | call_tapped | status_changed | spam_released |
      // report_sent | exported | deleted
      type: a.string().required(),
      actor: a.string(), // owner | backup | agency | system
      metadata: a.json(), // no form content, no private links
      deleteAfter: a.datetime(), // 365 days
    })
    .secondaryIndexes((index) => [
      index('leadId').sortKeys(['sortAt']).queryField('listEventsByLead'),
      index('tenantId').sortKeys(['sortAt']).queryField('listEventsByTenant'),
      index('clientId').sortKeys(['sortAt']).queryField('listEventsByClient'),
    ])
    .authorization((allow) => [allow.owner()]),

  MonthlyTotals: a
    .model({
      tenantId: a.string().required(),
      sortAt: a.datetime().required(),
      clientId: a.id(),
      month: a.string().required(), // YYYY-MM in client timezone
      genuineLeads: a.integer().default(0),
      previousMonthGenuineLeads: a.integer(),
      medianFirstActionMinutes: a.float(),
      won: a.integer().default(0), // "marked as won by your team" — never verified sales
      lost: a.integer().default(0),
      stillOpen: a.integer().default(0),
      neverOpened: a.integer().default(0),
      spamBlocked: a.integer().default(0),
      reportStatus: a.string().default('draft'), // draft | reviewed | sent
      agencyNote: a.string(),
      reportSentAt: a.datetime(),
      // Counts/medians only — no visitor details. Kept for life of account.
    })
    .secondaryIndexes((index) => [
      index('tenantId').sortKeys(['sortAt']).queryField('listTotalsByTenant'),
      index('clientId').sortKeys(['month']).queryField('listTotalsByClient'),
    ])
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
    apiKeyAuthorizationMode: { expiresInDays: 365 },
  },
});
