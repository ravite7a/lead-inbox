import { defineAuth } from '@aws-amplify/backend';

export const auth = defineAuth({
  loginWith: { email: true },
  // PRD security requirement: agency accounts require MFA (authenticator app).
  multifactor: {
    mode: 'REQUIRED',
    totp: true,
  },
  accountRecovery: 'EMAIL_ONLY',
});
