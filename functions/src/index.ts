/**
 * The Cloud Function: the whole REST API as one 2nd-gen HTTPS function in
 * `us-central1` (D-003, D-020). Firebase Hosting rewrites `/api/**` to it and
 * passes the full path through, so routes include the `/api/v1` prefix.
 */
import { onRequest } from 'firebase-functions/v2/https';
import { createApp } from './app';

export const api = onRequest({ region: 'us-central1' }, createApp());
