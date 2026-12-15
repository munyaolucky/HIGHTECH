import type { Request, Response } from "express";
import { annualCalendarService } from "./calendar.service.ts";

/** GET /annual-calendar?year=YYYY — generated in memory; MANUAL dates come from the authority registry when configured. */
export function annualCalendarHandler(req: Request, res: Response): void {
  const nowYear = new Date().getFullYear();
  const raw = typeof req.query.year === "string" ? Number(req.query.year) : nowYear;
  const year = Number.isInteger(raw) && raw >= 2000 && raw <= 2100 ? raw : nowYear;
  res.json({ success: true, data: annualCalendarService.getCalendar(year) });
}
