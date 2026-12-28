# Security

LeadInbox stores other businesses' customer enquiries, so security is a
product feature, not an afterthought.

## What we do

- **Owner isolation:** every form/submission belongs to one account;
  enforced server-side (`allow.owner()`), not just hidden in the UI.
- **Create-only public endpoint:** website forms can submit, never read.
- **Input validation:** 32 KB body limit, field allow-list, type checks,
  email validation (`amplify/functions/submit/validate.ts`).
- **Abuse protection:** honeypot field, per-IP and per-form rate limits,
  spam quarantine (spam is never alerted, auto-deleted after 30 days).
- **No PII in logs:** logs contain form ids and spam scores only.
- **Encryption:** HTTPS in transit; DynamoDB encryption at rest.
- **MFA:** authenticator-app MFA available on every account.
- **Security headers:** HSTS, CSP, frame denial, etc. (`customHttp.yml`).
- **Secrets:** never in git. Amplify secrets / AWS Secrets Manager only.
  `.env` is gitignored; `.env.example` contains no real values.
- **Dependencies:** Dependabot weekly + `npm audit` in CI.
- **Data rights:** CSV export and delete-all-data in the dashboard.
  Retention: spam 30 days, other submissions 365 days by default.

## What we do NOT do (yet)

- No SOC 2 / ISO 27001 certification. Do not use LeadInbox for
  healthcare (HIPAA), payment-card, or similarly regulated intake forms.
- Rate limiting is per-Lambda-container in v1; production should add
  API Gateway throttling / AWS WAF and DynamoDB-backed counters.
- Backups: enable DynamoDB point-in-time recovery before paid launch.

## Reporting a vulnerability

Email the maintainer (add a real security@ address before launch).
Please do not open a public issue for security reports.
