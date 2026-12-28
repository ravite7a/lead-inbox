# LeadInbox

Form backend + lead triage for agencies and freelancers. Point any website
contact form at LeadInbox; submissions land in one inbox, labelled
**hot / normal / support / spam**, with a one-line summary.

Pattern: Web3Forms-style utility, narrowed to agencies/freelancers with
triage + alerts as the differentiator. Pricing idea: $19/mo Starter,
$49/mo Agency.

## Stack

- Frontend: React + Vite + TypeScript
- Backend: AWS Amplify Gen 2 (`amplify/`)
  - Auth: email login (Cognito via Amplify)
  - Data: AppSync + DynamoDB — `FormEndpoint`, `Submission`
  - Public form submissions use API-key create-only access
- Triage v1: explainable rules in `src/triage.ts` (no AI key needed).
  Swap in Bedrock/OpenAI in a Lambda later behind the same interface.

## Run locally (demo mode, no AWS needed)

```bash
npm install
npm run dev
```

Demo mode saves forms/submissions in browser localStorage so you can click
through the whole product before connecting AWS.

## Connect AWS Amplify

You need: an AWS account and AWS CLI credentials configured locally
(`aws configure`), or use Amplify Hosting connected to your GitHub repo.

Local sandbox backend:

```bash
npx ampx sandbox
```

This deploys a personal cloud sandbox and generates `amplify_outputs.json`
(gitignored). The frontend picks it up automatically on next `npm run dev`.

Production: push to GitHub, then in the AWS Amplify console:
**Create app → GitHub → select repo/branch (`main`)**.

The repo now includes `amplify.yml`, so do not rely on console
auto-detection alone. That build spec is what deploys the Gen 2 backend
first (`npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`,
which generates `amplify_outputs.json`) and then builds the frontend
(`npm run build`, output `dist`). Without the backend phase, the site can
deploy in demo mode with no real auth/data backend behind it.

First-deploy checklist:

1. Create an empty GitHub repo, unzip, commit, and push to `main`.
   Confirm `amplify.yml`, `customHttp.yml`, and `.github/` are in the push,
   and that no `.env` or `amplify_outputs.json` was committed.
2. In AWS, pick one region and stay there (us-east-1 is fine to start).
   Set a small AWS Budgets alert before the first deploy.
3. Amplify console → Create app → GitHub → repo → `main`. Keep the
   `amplify.yml` build settings as committed.
4. Watch the build log for the backend phase / CloudFormation deployment,
   not just a successful frontend build. A green frontend-only build is
   not proof the backend deployed.
5. Open the Amplify URL and confirm the security headers from
   `customHttp.yml` are present. The dashboard still uses localStorage
   demo data until step 3 under "What is NOT built yet" is wired, so do
   not put real customer leads in yet.

## What is NOT built yet (next steps, in order)

1. Public submit endpoint (Lambda/API) that embedded forms POST to,
   runs triage server-side, and writes a `Submission`.
2. Email + Slack alerts on hot leads (SES + webhook).
3. Auth-gated dashboard reading real data via Amplify Data client
   (demo mode uses localStorage today).
4. Stripe billing ($19 / $49 plans) + submission limits.
5. Landing page + SEO page: "form backend with Slack alerts".

## Validation before building more

Talk to 10 agencies/freelancers. Offer free migration from their current
form tool. Charge from the first customer — no free-forever plan.

## Security

See [SECURITY.md](./SECURITY.md). In short: owner-isolated data,
create-only public submit endpoint with validation, honeypot, rate
limiting and spam quarantine, no PII in logs, MFA, security headers,
CSV export + delete-all-data, spam auto-deleted after 30 days.
Privacy policy template: `docs/PRIVACY-TEMPLATE.md` (legal review needed).
