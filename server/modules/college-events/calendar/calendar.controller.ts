import type { Request, Response, NextFunction } from "express";
import { annualCalendarService } from "./calendar.service.ts";

const CATEGORY_MAP: Record<string, string> = {
  KENYA_PUBLIC: "NATIONAL",
  KENYA_CULTURAL: "NATIONAL",
  NATIONAL: "NATIONAL",
  INTERNATIONAL: "INTERNATIONAL",
  RELIGIOUS: "RELIGIOUS",
  ACADEMIC: "ACADEMIC",
  COLLEGE: "COLLEGE",
  SPORTS: "COLLEGE",
};

/** GET /annual-calendar?year=YYYY[&category=INTERNATIONAL][&search=education] — spec §4.14. */
export function annualCalendarController(req: Request, res: Response, next: NextFunction): void {
  try {
    const year = req.query.year === undefined ? new Date().getFullYear() : Number(req.query.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2200) {
      res.status(400).json({ success: false, code: "INVALID_CALENDAR_YEAR", error: "Supply a valid calendar year (2000-2200)." });
      return;
    }
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    if (search && search.length > 100) {
      res.status(400).json({ success: false, code: "SEARCH_TOO_LONG", error: "Search must not exceed 100 characters." });
      return;
    }
    let category: string | undefined;
    if (typeof req.query.category === "string" && req.query.category) {
      category = CATEGORY_MAP[req.query.category.toUpperCase()];
      if (!category) {
        res.status(400).json({ success: false, code: "INVALID_CALENDAR_CATEGORY", error: "The requested category is invalid." });
        return;
      }
    }
    res.json({ success: true, data: annualCalendarService.getCalendar(year, { category, search }) });
  } catch (error) {
    next(error);
  }
}

export const annualCalendarHandler = annualCalendarController;
