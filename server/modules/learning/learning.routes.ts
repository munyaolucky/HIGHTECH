import { Router, type Request, type Response, type NextFunction } from "express";

import {
  LearningService,
  LearningServiceError,
} from "./learning.service";

import type {
  LearningActor,
  CreateCourseInput,
  CreateLessonInput,
  CreateVirtualClassInput,
  CreatePhysicalClassInput,
} from "./learning.repository";

import {
  objectBody,
  stringField,
  numberField,
  dateField,
  booleanField,
  enumField,
} from "./learning.validation";

export interface LearningRequest extends Request {
  learningActor?: LearningActor;
}

export type LearningAuthentication = (
  req: Request,
  res: Response,
  next: NextFunction
) => void;

export type LearningPermissionCheck = (
  permission: string
) => (
  req: Request,
  res: Response,
  next: NextFunction
) => void;

export interface LearningRouteDependencies {
  service: LearningService;
  authenticate: LearningAuthentication;
  requirePermission: LearningPermissionCheck;
  resolveActor: (req: Request) => LearningActor;
}

const permission = {
  courseView: "learning.course.view",
  courseCreate: "learning.course.create",
  lessonView: "learning.lesson.view",
  lessonCreate: "learning.lesson.create",
  lessonPublish: "learning.lesson.publish",
  materialView: "learning.material.view",
  virtualView: "learning.virtual_class.view",
  virtualCreate: "learning.virtual_class.create",
  physicalView: "learning.physical_class.view",
  physicalCreate: "learning.physical_class.create",
  attendanceRecord: "learning.attendance.record",
  assignmentCreate: "learning.assignment.create",
  assignmentSubmit: "learning.assignment.submit",
} as const;

function asyncHandler(
  fn: (req: LearningRequest, res: Response) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as LearningRequest, res)).catch(next);
  };
}

function success(res: Response, data: unknown, status = 200) {
  return res.status(status).json({ success: true, data });
}

function actorFrom(req: LearningRequest): LearningActor {
  if (!req.learningActor) {
    throw new LearningServiceError("Authenticated user context is missing.", 401);
  }
  return req.learningActor;
}

export function createLearningRouter(dependencies: LearningRouteDependencies) {
  const router = Router();
  const { service, authenticate, requirePermission, resolveActor } = dependencies;

  router.use(authenticate);

  router.use((req, _res, next) => {
    try {
      (req as LearningRequest).learningActor = resolveActor(req);
      next();
    } catch (error) {
      next(error);
    }
  });

  router.get(
    "/courses",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.listCourses(actorFrom(req))))
  );

  router.get(
    "/courses/:courseId",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.getCourse(actorFrom(req), req.params.courseId)))
  );

  router.post(
    "/courses",
    requirePermission(permission.courseCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input: CreateCourseInput = {
        courseCode: stringField(body, "courseCode", { required: true, maxLength: 40 })!,
        courseName: stringField(body, "courseName", { required: true, maxLength: 180 })!,
        description: stringField(body, "description", { maxLength: 5000 }),
        deliveryMode: enumField(body, "deliveryMode", ["ONLINE", "PHYSICAL", "HYBRID"] as const),
        departmentId: stringField(body, "departmentId", { required: true, maxLength: 128 })!,
        lecturerId: stringField(body, "lecturerId", { maxLength: 128 }),
        term: stringField(body, "term", { required: true, maxLength: 40 })!,
        academicYear: stringField(body, "academicYear", { required: true, maxLength: 30 })!,
      };
      if (body.startDate !== undefined) input.startDate = dateField(body, "startDate");
      if (body.endDate !== undefined) input.endDate = dateField(body, "endDate");
      return success(res, await service.createCourse(actorFrom(req), input), 201);
    })
  );

  router.get(
    "/courses/:courseId/lessons",
    requirePermission(permission.lessonView),
    asyncHandler(async (req, res) => success(res, await service.listLessons(actorFrom(req), req.params.courseId)))
  );

  router.post(
    "/lessons",
    requirePermission(permission.lessonCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input: CreateLessonInput = {
        courseId: stringField(body, "courseId", { required: true, maxLength: 128 })!,
        title: stringField(body, "title", { required: true, maxLength: 180 })!,
        description: stringField(body, "description", { maxLength: 5000 }),
        contentType: enumField(body, "contentType", ["TEXT", "VIDEO", "AUDIO", "PDF", "DOCUMENT", "PRESENTATION", "EXTERNAL_LINK", "SCORM"] as const),
        content: stringField(body, "content", { maxLength: 50000 }),
        videoUrl: stringField(body, "videoUrl", { maxLength: 2048 }),
        durationMinutes: numberField(body, "durationMinutes", { minimum: 1, maximum: 1440 }),
        orderNumber: numberField(body, "orderNumber", { required: true, minimum: 1, maximum: 10000 })!,
      };
      return success(res, await service.createLesson(actorFrom(req), input), 201);
    })
  );

  router.patch(
    "/lessons/:lessonId",
    requirePermission(permission.lessonCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input: Partial<CreateLessonInput> = {};
      const title = stringField(body, "title", { maxLength: 180 });
      const description = stringField(body, "description", { maxLength: 5000 });
      const content = stringField(body, "content", { maxLength: 50000 });
      const videoUrl = stringField(body, "videoUrl", { maxLength: 2048 });
      if (title !== undefined) input.title = title;
      if (description !== undefined) input.description = description;
      if (content !== undefined) input.content = content;
      if (videoUrl !== undefined) input.videoUrl = videoUrl;
      return success(res, await service.updateLesson(actorFrom(req), req.params.lessonId, input));
    })
  );

  router.post(
    "/lessons/:lessonId/publish",
    requirePermission(permission.lessonPublish),
    asyncHandler(async (req, res) => success(res, await service.publishLesson(actorFrom(req), req.params.lessonId)))
  );

  router.get(
    "/lessons/:lessonId/materials",
    requirePermission(permission.materialView),
    asyncHandler(async (req, res) => success(res, await service.listMaterials(actorFrom(req), req.params.lessonId)))
  );

  router.get(
    "/virtual-classes",
    requirePermission(permission.virtualView),
    asyncHandler(async (req, res) => success(res, await service.listVirtualClasses(actorFrom(req))))
  );

  router.post(
    "/virtual-classes",
    requirePermission(permission.virtualCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input: CreateVirtualClassInput = {
        courseId: stringField(body, "courseId", { required: true, maxLength: 128 })!,
        title: stringField(body, "title", { required: true, maxLength: 180 })!,
        description: stringField(body, "description", { maxLength: 5000 }),
        scheduledStart: dateField(body, "scheduledStart"),
        scheduledEnd: dateField(body, "scheduledEnd"),
      };
      return success(res, await service.createVirtualClass(actorFrom(req), input), 201);
    })
  );

  router.get(
    "/physical-classes",
    requirePermission(permission.physicalView),
    asyncHandler(async (req, res) => success(res, await service.listPhysicalClasses(actorFrom(req))))
  );

  router.post(
    "/physical-classes",
    requirePermission(permission.physicalCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input: CreatePhysicalClassInput = {
        courseId: stringField(body, "courseId", { required: true, maxLength: 128 })!,
        classroomId: stringField(body, "classroomId", { required: true, maxLength: 128 })!,
        title: stringField(body, "title", { required: true, maxLength: 180 })!,
        scheduledStart: dateField(body, "scheduledStart"),
        scheduledEnd: dateField(body, "scheduledEnd"),
      };
      return success(res, await service.createPhysicalClass(actorFrom(req), input), 201);
    })
  );

  router.post(
    "/sessions/:sessionId/attendance",
    requirePermission(permission.attendanceRecord),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const input = {
        sessionId: req.params.sessionId,
        studentId: stringField(body, "studentId", { required: true, maxLength: 128 })!,
        status: enumField(body, "status", ["PRESENT", "LATE", "ABSENT", "EXCUSED", "REMOTE"] as const),
        remarks: stringField(body, "remarks", { maxLength: 1000 }),
      };
      return success(res, await service.recordAttendance(actorFrom(req), input), 201);
    })
  );

  router.post(
    "/sessions/:sessionId/check-in",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.checkInStudent(actorFrom(req), req.params.sessionId)))
  );

  router.get(
    "/virtual-classes/:sessionId",
    requirePermission(permission.virtualView),
    asyncHandler(async (req, res) => success(res, await service.getVirtualClass(actorFrom(req), req.params.sessionId)))
  );

  router.post(
    "/virtual-classes/:sessionId/join",
    requirePermission(permission.virtualView),
    asyncHandler(async (req, res) => success(res, await service.joinVirtualClass(actorFrom(req), req.params.sessionId)))
  );

  router.get(
    "/physical-classes/:sessionId",
    requirePermission(permission.physicalView),
    asyncHandler(async (req, res) => success(res, await service.getPhysicalClass(actorFrom(req), req.params.sessionId)))
  );

  router.get(
    "/courses/:courseId/progress",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.getCourseProgress(actorFrom(req), req.params.courseId, typeof req.query.studentId === "string" ? req.query.studentId : undefined)))
  );

  router.get(
    "/courses/:courseId/attendance",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.listCourseAttendance(actorFrom(req), req.params.courseId)))
  );

  router.get(
    "/courses/:courseId/assignments",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.listAssignments(actorFrom(req), req.params.courseId)))
  );

  router.post(
    "/assignments",
    requirePermission(permission.assignmentCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      return success(res, await service.createAssignment(actorFrom(req), {
        courseId: stringField(body, "courseId", { required: true, maxLength: 128 })!,
        title: stringField(body, "title", { required: true, maxLength: 180 })!,
        instructions: stringField(body, "instructions", { required: true, maxLength: 20000 })!,
        totalMarks: numberField(body, "totalMarks", { required: true, minimum: 1, maximum: 1000 })!,
        availableFrom: dateField(body, "availableFrom"),
        dueDate: dateField(body, "dueDate"),
        allowLateSubmission: booleanField(body, "allowLateSubmission") ?? false,
      }), 201);
    })
  );

  router.get(
    "/assignments/:assignmentId",
    requirePermission(permission.courseView),
    asyncHandler(async (req, res) => success(res, await service.getAssignment(actorFrom(req), req.params.assignmentId)))
  );

  router.post(
    "/assignments/:assignmentId/submissions",
    requirePermission(permission.assignmentSubmit),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      return success(res, await service.submitAssignment(actorFrom(req), req.params.assignmentId, {
        text: stringField(body, "text", { maxLength: 50000 }),
        fileName: stringField(body, "fileName", { maxLength: 255 }),
        contentBase64: stringField(body, "contentBase64", { maxLength: 8_000_000 }),
      }), 201);
    })
  );

  router.get(
    "/materials/:materialId/download",
    requirePermission(permission.materialView),
    asyncHandler(async (req, res) => {
      const material = await service.getMaterial(actorFrom(req), req.params.materialId);
      return success(res, {
        downloadUrl: material.downloadUrl ?? "",
        fileName: material.fileName ?? material.title,
        mimeType: material.mimeType ?? null,
      });
    })
  );

  router.post(
    "/lessons/:lessonId/materials",
    requirePermission(permission.lessonCreate),
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      return success(res, await service.createMaterial(actorFrom(req), req.params.lessonId, {
        title: stringField(body, "title", { required: true, maxLength: 180 })!,
        description: stringField(body, "description", { maxLength: 5000 }),
        fileName: stringField(body, "fileName", { maxLength: 255 }),
        mimeType: stringField(body, "mimeType", { maxLength: 120 }),
        downloadUrl: stringField(body, "downloadUrl", { maxLength: 2048 }),
        materialType: enumField(body, "materialType", ["TEXT", "VIDEO", "AUDIO", "PDF", "DOCUMENT", "PRESENTATION", "EXTERNAL_LINK", "SCORM"] as const),
      }), 201);
    })
  );

  router.post(
    "/lessons/:lessonId/complete",
    requirePermission(permission.lessonView),
    asyncHandler(async (req, res) => success(res, await service.completeLesson(actorFrom(req), req.params.lessonId)))
  );

  router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof LearningServiceError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: "An unexpected learning service error occurred." });
  });

  return router;
}
