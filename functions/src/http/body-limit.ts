/**
 * Request body cap (D-037). Cloud Functions (and its emulator) parse the body
 * before Express sees it, with their own 32 MB limit, and keep the bytes in
 * `req.rawBody`; `express.json`'s limit then never runs. This check measures
 * the raw body when there is one, otherwise the declared `Content-Length`.
 * `express.json({ limit })` still guards bodies that arrive unparsed.
 */
import type { NextFunction, Request, Response } from 'express';
import { payloadTooLarge } from './errors';

export function bodyLimit(maxBytes: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const raw = (req as Request & { rawBody?: Buffer }).rawBody;
    const size = raw === undefined ? Number(req.headers['content-length'] ?? 0) : raw.length;
    next(size > maxBytes ? payloadTooLarge() : undefined);
  };
}
