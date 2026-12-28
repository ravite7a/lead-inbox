import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
  FormEndpoint: a
    .model({
      name: a.string().required(),
      notifyEmail: a.string(),
      slackWebhookUrl: a.string(),
      submissions: a.hasMany('Submission', 'formEndpointId'),
    })
    .authorization((allow) => [allow.owner()]),

  Submission: a
    .model({
      formEndpointId: a.id(),
      formEndpoint: a.belongsTo('FormEndpoint', 'formEndpointId'),
      name: a.string(),
      email: a.email(),
      message: a.string(),
      payload: a.json(),
      // hot | normal | support | spam
      triage: a.string(),
      spamScore: a.integer(),
      summary: a.string(),
      status: a.string().default('new'), // new | read | archived
      // Data minimisation / retention: spam 30 days, others 365 by default.
      // A scheduled cleanup job deletes rows past deleteAfter.
      deleteAfter: a.datetime(),
    })
    // Owner manages submissions; public (API key) can only create one,
    // which is what an embedded website form needs.
    .authorization((allow) => [
      allow.owner(),
      allow.publicApiKey().to(['create']),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
    apiKeyAuthorizationMode: { expiresInDays: 365 },
  },
});
