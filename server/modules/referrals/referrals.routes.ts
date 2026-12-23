import {
  Router,
  type Request,
  type Response,
  type NextFunction,
  type RequestHandler,
} from "express";

import {
  ReferralError,
  ReferralService,
} from "./referrals.service";

import {
  validateCreateReferralLead,
  validatePagination,
} from "./referrals.validation";

import {
  REFERRAL_PERMISSIONS,
} from "./referrals.permissions";

import {
  createRequestFingerprint,
  normalizeCode,
  referralErrorResponse,
  safeCampaignValue,
  safeText,
} from "./referrals.security";

import {
  ReferralRepository,
} from "./referrals.repository";

import type {
  ReferralPrincipal,
} from "./referrals.types";

export interface ReferralRequest extends Request {
  referralPrincipal?: ReferralPrincipal;
}

export interface ReferralAdminOverview {
  totalCodes: number;
  activeCodes: number;
  totalVisits: number;
  totalLeads: number;
  totalApplications: number;
  totalAdmitted: number;
  totalEnrolled: number;
  topReferrers: Array<{
    studentId: string;
    referralCode: string;
    referrals: number;
    applications: number;
    enrolled: number;
  }>;
}

export interface ReferralAdminService {
  getOverview(): Promise<ReferralAdminOverview>;

  listLeads(input: {
    page: number;
    pageSize: number;
    status?: string;
    search?: string;
    referralCode?: string;
  }): Promise<{
    rows: unknown[];
    total: number;
  }>;

  verifyAttribution(input: {
    attributionId: string;
    status: "ADMITTED" | "ENROLLED" | "REJECTED";
    adminUserId: string;
    note?: string;
  }): Promise<void>;
}

export interface ReferralRouteDependencies {
  referralService: ReferralService;
  referralRepository: ReferralRepository;
  adminService: ReferralAdminService;

  authenticate: RequestHandler;

  requirePermission: (
    permission: string,
  ) => RequestHandler;

  publicVisitRateLimit: RequestHandler;
  publicEnquiryRateLimit: RequestHandler;

  fingerprintSecret: string;
  publicBaseUrl: string;

  /*
   * Optional middleware supplied by the application for
   * CSRF/origin validation on public write endpoints.
   */
  validatePublicOrigin?: RequestHandler;
}

function getPrincipal(
  request: ReferralRequest,
): ReferralPrincipal {
  const principal = request.referralPrincipal;

  if (!principal) {
    throw new ReferralError(
      "Authentication is required.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  return principal;
}

function getStudentId(
  principal: ReferralPrincipal,
): string {
  if (!principal.studentId) {
    throw new ReferralError(
      "This feature is available to student accounts.",
      403,
      "STUDENT_ACCOUNT_REQUIRED",
    );
  }

  return principal.studentId;
}

function asyncHandler(
  handler: (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    handler(request, response, next).catch(next);
  };
}

export function createReferralRouter(
  dependencies: ReferralRouteDependencies,
): Router {
  const router = Router();

  const {
    referralService,
    referralRepository,
    adminService,
    authenticate,
    requirePermission,
    publicVisitRateLimit,
    publicEnquiryRateLimit,
    fingerprintSecret,
    publicBaseUrl,
    validatePublicOrigin,
  } = dependencies;

  /*
   * STUDENT DASHBOARD
   */

  router.get(
    "/student/referrals/dashboard",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.STUDENT_VIEW_OWN),
    asyncHandler(async (request, response) => {
      const principal = getPrincipal(
        request as ReferralRequest,
      );

      const studentId = getStudentId(principal);

      const dashboard =
        await referralService.getStudentDashboard(studentId);

      response.json({
        success: true,
        data: dashboard,
      });
    }),
  );

  /*
   * STUDENT REFERRAL LEADS
   *
   * Only the authenticated student's own leads are returned.
   * The student ID is resolved from the authenticated principal.
   * A caller cannot supply another student's referral code.
   */

  router.get(
    "/student/referrals/leads",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.STUDENT_VIEW_OWN),
    asyncHandler(async (request, response) => {
      const principal = getPrincipal(
        request as ReferralRequest,
      );

      const studentId = getStudentId(principal);

      const referralCode =
        await referralService.getOrCreateStudentCode(studentId);

      const { page, pageSize } = validatePagination(
        request.query.page,
        request.query.pageSize,
      );

      const result =
        await referralRepository.listStudentLeads(
          referralCode.referralCode,
          page,
          pageSize,
        );

      response.json({
        success: true,
        data: result,
      });
    }),
  );

  /*
   * PUBLIC REFERRAL VISIT
   */

  const visitMiddlewares: RequestHandler[] = [
    publicVisitRateLimit,
  ];

  if (validatePublicOrigin) {
    visitMiddlewares.push(validatePublicOrigin);
  }

  router.post(
    "/public/referrals/:code/visit",
    ...visitMiddlewares,
    asyncHandler(async (request, response) => {
      const code = normalizeCode(request.params.code);

      if (!code) {
        throw new ReferralError(
          "Invalid referral code.",
          400,
          "INVALID_REFERRAL_CODE",
        );
      }

      const fingerprint = createRequestFingerprint(
        request,
        fingerprintSecret,
      );

      const body =
        request.body && typeof request.body === "object"
          ? request.body as Record<string, unknown>
          : {};

      const landingPath = safeText(
        body.landingPath,
        300,
      );

      const campaignSource = safeCampaignValue(
        body.campaignSource,
      );

      const campaignMedium = safeCampaignValue(
        body.campaignMedium,
      );

      const campaignName = safeCampaignValue(
        body.campaignName,
      );

      await referralService.recordVisit({
        referralCode: code,
        visitorFingerprint: fingerprint,
        landingPath,
        campaignSource,
        campaignMedium,
        campaignName,
      });

      response.status(202).json({
        success: true,
        message: "Referral visit recorded.",
      });
    }),
  );

  /*
   * PUBLIC ENQUIRY SUBMISSION
   */

  const enquiryMiddlewares: RequestHandler[] = [
    publicEnquiryRateLimit,
  ];

  if (validatePublicOrigin) {
    enquiryMiddlewares.push(validatePublicOrigin);
  }

  router.post(
    "/public/referrals/:code/enquiries",
    ...enquiryMiddlewares,
    asyncHandler(async (request, response) => {
      const code = normalizeCode(request.params.code);

      if (!code) {
        throw new ReferralError(
          "Invalid referral code.",
          400,
          "INVALID_REFERRAL_CODE",
        );
      }

      const body =
        request.body && typeof request.body === "object"
          ? request.body as Record<string, unknown>
          : {};

      const validation = validateCreateReferralLead({
        ...body,
        referralCode: code,
      });

      if (!validation.valid) {
        response.status(422).json({
          success: false,
          code: "VALIDATION_FAILED",
          errors: validation.errors,
        });
        return;
      }

      const leadInput = validation.data;

      if (!leadInput) {
        response.status(422).json({
          success: false,
          code: "VALIDATION_FAILED",
          errors: validation.errors,
        });
        return;
      }

      const result = await referralService.createLead(
        leadInput,
      );

      response.status(201).json({
        success: true,
        data: result,
      });
    }),
  );

  /*
   * ADMIN OVERVIEW
   */

  router.get(
    "/admin/referrals/overview",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.ADMIN_VIEW),
    asyncHandler(async (_request, response) => {
      const overview =
        await adminService.getOverview();

      response.json({
        success: true,
        data: overview,
      });
    }),
  );

  /*
   * ADMIN LEAD MANAGEMENT
   */

  router.get(
    "/admin/referrals/leads",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.ADMIN_VIEW),
    asyncHandler(async (request, response) => {
      const { page, pageSize } = validatePagination(
        request.query.page,
        request.query.pageSize,
      );

      const status = safeText(
        request.query.status,
        30,
      ).toUpperCase();

      const search = safeText(
        request.query.search,
        100,
      );

      const referralCode = request.query.referralCode
        ? normalizeCode(request.query.referralCode)
        : undefined;

      if (request.query.referralCode && !referralCode) {
        throw new ReferralError(
          "Invalid referral code filter.",
          400,
          "INVALID_REFERRAL_FILTER",
        );
      }

      const result = await adminService.listLeads({
        page,
        pageSize,
        status: status || undefined,
        search: search || undefined,
        referralCode: referralCode ?? undefined,
      });

      response.json({
        success: true,
        data: result,
      });
    }),
  );

  /*
   * ADMIN SUSPENSION
   */

  router.patch(
    "/admin/referrals/:code/suspend",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.ADMIN_SUSPEND),
    asyncHandler(async (request, response) => {
      const principal = getPrincipal(
        request as ReferralRequest,
      );

      const code = normalizeCode(request.params.code);

      if (!code) {
        throw new ReferralError(
          "Invalid referral code.",
          400,
          "INVALID_REFERRAL_CODE",
        );
      }

      const reason = safeText(
        request.body?.reason,
        500,
      );

      await referralService.suspendReferralCode(
        code,
        reason,
        principal.userId,
      );

      response.json({
        success: true,
        message: "Referral code suspended.",
      });
    }),
  );

  /*
   * ADMIN ATTRIBUTION VERIFICATION
   */

  router.patch(
    "/admin/referrals/attributions/:id/verify",
    authenticate,
    requirePermission(REFERRAL_PERMISSIONS.ADMIN_VERIFY),
    asyncHandler(async (request, response) => {
      const principal = getPrincipal(
        request as ReferralRequest,
      );

      const attributionId = safeText(
        request.params.id,
        100,
      );

      const body = request.body as Record<string, unknown>;

      const status = body.status;

      if (
        status !== "ADMITTED" &&
        status !== "ENROLLED" &&
        status !== "REJECTED"
      ) {
        throw new ReferralError(
          "Invalid verification status.",
          400,
          "INVALID_VERIFICATION_STATUS",
        );
      }

      const note = safeText(body.note, 1000);

      await adminService.verifyAttribution({
        attributionId,
        status,
        adminUserId: principal.userId,
        note: note || undefined,
      });

      response.json({
        success: true,
        message: "Referral attribution updated.",
      });
    }),
  );

  /*
   * HEALTH / READINESS
   */

  router.get(
    "/public/referrals/health",
    (_request, response) => {
      response.json({
        success: true,
        module: "referrals",
        status: "available",
      });
    },
  );

  return router;
}