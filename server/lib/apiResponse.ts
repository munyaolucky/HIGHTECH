import type { Response } from 'express';

export function sendOk<T>(res: Response, data: T, meta?: Record<string, unknown>): void {
  res.status(200).json(meta ? { success: true, data, meta } : { success: true, data });
}

export function sendCreated<T>(res: Response, data: T, meta?: Record<string, unknown>): void {
  res.status(201).json(meta ? { success: true, data, meta } : { success: true, data });
}

export function sendFail(res: Response, statusCode: number, error: string, code?: string): void {
  res.status(statusCode).json(code ? { success: false, code, error } : { success: false, error });
}
