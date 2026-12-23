import type {
  ErrorRequestHandler,
} from "express";

import {
  referralErrorResponse,
} from "./referrals.security";

export const referralErrorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  referralErrorResponse(error, response);
};