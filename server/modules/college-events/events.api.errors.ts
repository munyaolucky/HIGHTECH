import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';

export class EventApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'EventApiError';
  }
}

export function eventNotFound(
  message = 'The requested event was not found.'
): EventApiError {
  return new EventApiError(404, 'EVENT_NOT_FOUND', message);
}

export function eventConflict(message: string): EventApiError {
  return new EventApiError(409, 'EVENT_CONFLICT', message);
}

export const eventApiErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (error instanceof EventApiError) {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  next(error);
};
