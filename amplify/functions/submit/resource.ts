import { defineFunction } from '@aws-amplify/backend';

export const submitFunction = defineFunction({
  name: 'submit',
  entry: './handler.ts',
  timeoutSeconds: 10,
  memoryMB: 256,
  // No secrets in code. Add via Amplify secrets / Secrets Manager, e.g.:
  // environment: { SES_FROM_EMAIL: secret('SES_FROM_EMAIL') }
});
