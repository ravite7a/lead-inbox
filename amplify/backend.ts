import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { submitFunction } from './functions/submit/resource';

defineBackend({ auth, data, submitFunction });
