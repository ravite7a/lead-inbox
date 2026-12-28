import { defineAuth } from '@aws-amplify/backend';

export const auth = defineAuth({
  loginWith: { email: true },
  // MFA available for every account (authenticator app). Encourage owners
  // to enable it in the dashboard; make it REQUIRED before enterprise plans.
  multifactor: {
    mode: 'OPTIONAL',
    totp: true,
  },
  accountRecovery: 'EMAIL_ONLY',
});
