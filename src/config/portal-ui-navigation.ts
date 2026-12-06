import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Home,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { hasPermission } from '../lib/permissions';

export interface PortalNavItem {
  id: string;
  label: string;
  path: string;
  icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  permission?: string;
  badge?: string | number;
}

export interface PortalNavGroup {
  id: string;
  label: string;
  items: PortalNavItem[];
}

export const STAFF_PORTAL_NAV: PortalNavGroup[] = [
  {
    id: 'core',
    label: 'Overview',
    items: [
      { id: 'overview', label: 'Dashboard', path: '/staff/dashboard', icon: Home },
      { id: 'tasks', label: 'My Tasks', path: '/staff/tasks', icon: ClipboardCheck },
      { id: 'approvals', label: 'Approvals', path: '/staff/approvals', icon: FileCheck2 },
    ],
  },
  {
    id: 'academics',
    label: 'Academics & Students',
    items: [
      {
        id: 'sis',
        label: 'Students (SIS)',
        path: '/staff/sis',
        icon: GraduationCap,
        permission: 'sis.students.read',
      },
      {
        id: 'teaching',
        label: 'Teaching & Courses',
        path: '/staff/module/lecturer',
        icon: BookOpen,
        permission: 'teaching.timetable.view',
      },
      {
        id: 'question-bank',
        label: 'Exams & Question Bank',
        path: '/staff/admin/question-bank',
        icon: ClipboardCheck,
        permission: 'exams.invigilate.sessions',
      },
      {
        id: 'certification',
        label: 'Results & Certificates',
        path: '/staff/admin/results-certificates',
        icon: Award,
        permission: 'admin.certification.manage',
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations & Governance',
    items: [
      {
        id: 'finance',
        label: 'Finance & Fees',
        path: '/staff/module/finance',
        icon: Wallet,
        permission: 'finance.read',
      },
      {
        id: 'hr',
        label: 'HR & People Ops',
        path: '/staff/hr/operations',
        icon: Briefcase,
        permission: 'hr.staff.read',
      },
      {
        id: 'users',
        label: 'Users & Access',
        path: '/staff/admin/users',
        icon: Users,
        permission: 'admin.users.manage',
      },
      {
        id: 'reports',
        label: 'Analytics & Reports',
        path: '/staff/reports',
        icon: ShieldCheck,
        permission: 'analytics.view',
      },
    ],
  },
  {
    id: 'system',
    label: 'Workspace & Support',
    items: [
      { id: 'help', label: 'Help & Support', path: '/staff/help', icon: HelpCircle },
      { id: 'settings', label: 'Settings', path: '/staff/settings', icon: Settings },
    ],
  },
];

export function filterNavByPermissions(
  groups: PortalNavGroup[],
  permissions: readonly string[]
): PortalNavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasPermission(permissions, item.permission)),
    }))
    .filter((group) => group.items.length > 0);
}
