import type { Request, Response, NextFunction } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import { getDb } from '../../data/store.ts';
import { LearningService } from './learning.service.ts';
import { StoreLearningRepository, resolveLearningStudent } from './learning.store.ts';
import { createLearningRouter } from './learning.routes.ts';
import type { LearningActor } from './learning.repository.ts';

const ROLE_PERMISSIONS: Record<string, string[]> = {
  'learning.course.view': ['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'STUDENT', 'PARENT'],
  'learning.course.create': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD'],
  'learning.lesson.view': ['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'STUDENT', 'PARENT'],
  'learning.lesson.create': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
  'learning.lesson.publish': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
  'learning.material.view': ['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'STUDENT', 'PARENT'],
  'learning.virtual_class.view': ['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'STUDENT', 'PARENT'],
  'learning.virtual_class.create': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
  'learning.physical_class.view': ['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'STUDENT', 'PARENT'],
  'learning.physical_class.create': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
  'learning.attendance.record': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
  'learning.assignment.create': ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'HOD', 'LECTURER'],
};

function resolveActor(req: Request): LearningActor {
  const actor = resolveModuleActor(req);
  let id = actor.id;
  let departmentId: string | null = actor.departmentId;
  if (actor.role === 'STUDENT') {
    const student = resolveLearningStudent(actor.id, actor.regNo, actor.email);
    if (student) {
      id = student.id;
      const programme = getDb().programmes.find((p) => p.id === student.programme || p.name === student.programme || p.code === student.programme);
      departmentId = programme?.departmentId ?? departmentId;
    }
  }
  return {
    id,
    role: actor.role || 'STUDENT',
    campusId: actor.campusId,
    departmentId,
  };
}

function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const actor = resolveModuleActor(req);
    const allowedRoles = ROLE_PERMISSIONS[permission] ?? [];
    if (actor.permissions.includes(permission) || allowedRoles.includes(actor.role)) {
      next();
      return;
    }
    res.status(403).json({ success: false, error: `Missing permission: ${permission}` });
  };
}

export function createConfiguredLearningRouter() {
  const service = new LearningService(new StoreLearningRepository());
  return createLearningRouter({
    service,
    authenticate: requirePortalAuth,
    requirePermission,
    resolveActor,
  });
}
