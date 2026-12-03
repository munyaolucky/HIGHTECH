import type { NextFunction, Request, Response } from 'express';

export class HttpRouteError extends Error {
  statusCode: number;
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch((err) => {
      if (err instanceof HttpRouteError) {
        res.status(err.statusCode).json(
          err.code
            ? { success: false, code: err.code, error: err.message }
            : { success: false, error: err.message }
        );
        return;
      }
      next(err);
    });
  };
}
