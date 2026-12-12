/**
 * The last middleware: every error becomes the spec's error shape. A `500`
 * never exposes internal details; the error is logged instead.
 */
import type { NextFunction, Request, Response } from 'express';
import { logger } from 'firebase-functions/logger';
import { HttpError, internalError, malformedJson, payloadTooLarge } from './errors';

/** body-parser marks its errors with a `type`. */
const bodyParserType = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;

function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  switch (bodyParserType(error)) {
    case 'entity.too.large':
      return payloadTooLarge();
    case 'entity.parse.failed':
      return malformedJson();
    default:
      logger.error('Unhandled API error', error);
      return internalError();
  }
}

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(error);
    return;
  }
  const httpError = toHttpError(error);
  res.status(httpError.status).json(httpError.body);
}
