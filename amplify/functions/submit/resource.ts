import { defineFunction } from '@aws-amplify/backend';

export const submitFunction = defineFunction({
  name: 'submit',
  entry: './handler.ts',
  timeoutSeconds: 10,
  memoryMB: 256,
  // No secrets in code. Add via Amplify secrets / Secrets Manager, e.g.:
  // SES_FROM_EMAIL, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, STRIPE_SECRET_KEY
  // (none of SES/Twilio/Stripe are wired yet — see backend.ts TODOs).
});
