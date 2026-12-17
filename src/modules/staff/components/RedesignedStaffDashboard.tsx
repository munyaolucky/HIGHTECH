import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Button,
  DataTable,
  PageHeader,
  PortalAlert,
  PortalCard,
  StatCard,
  StatusBadge,
  type Column,
} from '../../../components/ui/PortalUI';
import { hasPermission } from '../../../lib/permissions';

interface PendingApprovalRow {
  id: string;
  reference: string;
  requester: string;
  category: string;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED';
  submittedAt: string;
}

interface StaffScheduleItem {
  id: string;
  title: string;
  timeWindow: string;
  location: string;
  targetPath: string;
}

export interface RedesignedStaffDashboardProps {
  userName: string;
  roleTitle: string;
  activeCampus: string;
  permissions: readonly string[];
  stats: {
    enrolledStudents: number;
    pendingApprovals: number;
    openTasks: number;
    feeComplianceRate: string;
  };
  pendingApprovals?: PendingApprovalRow[];
  upcomingSchedule?: StaffScheduleItem[];
  onNavigate: (path: string) => void;
}

const DEFAULT_APPROVALS: PendingApprovalRow[] = [
  {
    id: 'apr-101',
    reference: 'ADM-2026-0419',
    requester: 'Admissions Desk',
    category: 'Intake Registration Verification',
    status: 'PENDING',
    submittedAt: 'Today · 09:40 EAT',
  },
  {
    id: 'apr-102',
    reference: 'TRX-2026-0182',
    requester: 'Academic Registry',
    category: 'Official Transcript Sign-Off',
    status: 'UNDER_REVIEW',
    submittedAt: 'Today · 11:15 EAT',
  },
  {
    id: 'apr-103',
    reference: 'FIN-2026-0891',
    requester: 'Student Finance',
    category: 'Installment Plan Clearance',
    status: 'PENDING',
    submittedAt: 'Yesterday · 16:05 EAT',
  },
];

const DEFAULT_SCHEDULE: StaffScheduleItem[] = [
  {
    id: 'sch-1',
    title: 'Trimester Curriculum & Moderation Review',
    timeWindow: '10:30 – 11:30 EAT',
    location: 'Senate Boardroom · Nairobi Main',
    targetPath: '/staff/calendar',
  },
  {
    id: 'sch-2',
    title: 'CBT Examination Readiness Check',
    timeWindow: '14:00 – 15:00 EAT',
    location: 'Computing Lab Block B',
    targetPath: '/staff/invigilator',
  },
  {
    id: 'sch-3',
    title: 'Department Workload & Leave Approvals',
    timeWindow: '16:00 – 16:45 EAT',
    location: 'Staff Workflow Queue',
    targetPath: '/staff/approvals',
  },
];

export function RedesignedStaffDashboard({
  userName,
  roleTitle,
  activeCampus,
  permissions,
  stats,
  pendingApprovals = DEFAULT_APPROVALS,
  upcomingSchedule = DEFAULT_SCHEDULE,
  onNavigate,
}: RedesignedStaffDashboardProps) {
  const canViewStudents = hasPermission(permissions, 'sis.students.read');
  const canViewFinance = hasPermission(permissions, 'finance.read');
  const canManageUsers = hasPermission(permissions, 'admin.users.manage');

  const approvalColumns: readonly Column<PendingApprovalRow>[] = [
    {
      key: 'reference',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[var(--ht-accent-text)]">
          {row.reference}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Workflow Item',
      render: (row) => (
        <div className="min-w-0">
          <div className="font-semibold text-[var(--ht-text)]">{row.category}</div>
          <div className="text-xs text-[var(--ht-text-muted)]">{row.requester}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      align: 'right',
      render: (row) => (
        <span className="text-xs text-[var(--ht-text-muted)] font-mono tabular-nums">
          {row.submittedAt}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${userName}`}
        description={`${roleTitle} · ${activeCampus}. Review your permitted operational queues, approvals, and institutional alerts below.`}
        breadcrumbs={[
          { label: 'HIGHTECH COLLEGE' },
          { label: 'Staff Portal' },
          { label: 'Executive Overview' },
        ]}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('/staff/tasks')}>
              <ClipboardCheck size={15} aria-hidden="true" />
              <span>My Tasks</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate('/staff/approvals')}>
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Review Approvals</span>
            </Button>
          </>
        }
      />

      <div className="ht-grid">
        <StatCard
          label="Enrolled Students"
          value={stats.enrolledStudents.toLocaleString()}
          hint={canViewStudents ? 'Active campus cohort' : 'Institutional summary'}
          icon={<GraduationCap size={20} />}
        />
        <StatCard
          label="Pending Approvals"
          value={stats.pendingApprovals}
          hint="Items awaiting authorization"
          icon={<CheckCircle2 size={20} />}
        />
        <StatCard
          label="Assigned Tasks"
          value={stats.openTasks}
          hint="Active departmental items"
          icon={<ClipboardCheck size={20} />}
        />
        <StatCard
          label="Fee Compliance"
          value={stats.feeComplianceRate}
          hint={canViewFinance ? 'Current term ledger' : 'Treasury summary'}
          icon={<Wallet size={20} />}
        />
      </div>

      <PortalAlert
        tone="info"
        title="Scoped Institutional Access Active"
        description={`Modules, actions, and reports shown in this portal are strictly enforced by your ${roleTitle} permissions across ${activeCampus}.`}
        action={
          <Button variant="secondary" size="sm" onClick={() => onNavigate('/staff/notifications')}>
            <Bell size={14} aria-hidden="true" />
            <span>Notices</span>
          </Button>
        }
      />

      <div className="ht-grid--asymmetric">
        <PortalCard
          title="Priority Approval Queue"
          description="Items routed for verification or departmental sign-off"
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('/staff/approvals')}>
              <span>Open Queue</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Button>
          }
        >
          <DataTable
            caption="Pending departmental approvals"
            columns={approvalColumns}
            rows={pendingApprovals}
            rowKey={(row) => row.id}
            onRowClick={() => onNavigate('/staff/approvals')}
            emptyTitle="No pending approvals"
            emptyDescription="All workflow approvals assigned to your role are up to date."
          />
        </PortalCard>

        <div className="space-y-5">
          <PortalCard
            title="Today's Academic Schedule"
            description="Key milestones and governance sessions"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('/staff/calendar')}>
                <CalendarDays size={14} aria-hidden="true" />
                <span>Calendar</span>
              </Button>
            }
          >
            <div className="divide-y divide-[var(--ht-border)]">
              {upcomingSchedule.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.targetPath)}
                  className="w-full py-3 first:pt-0 last:pb-0 text-left flex items-start justify-between gap-3 hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ht-text)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--ht-text-muted)] mt-0.5 truncate">
                      {item.location}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--ht-accent-text)] mt-1 tabular-nums">
                      {item.timeWindow}
                    </div>
                  </div>
                  <ArrowUpRight size={15} className="shrink-0 text-[var(--ht-text-subtle)] mt-1" />
                </button>
              ))}
            </div>
          </PortalCard>

          <PortalCard title="Quick Module Shortcuts" description="Direct access to permitted workspaces">
            <div className="flex flex-wrap gap-2">
              {canViewStudents && (
                <Button variant="secondary" size="sm" onClick={() => onNavigate('/staff/sis')}>
                  <GraduationCap size={14} aria-hidden="true" />
                  <span>Student Directory</span>
                </Button>
              )}
              {canViewFinance && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('/staff/module/finance')}
                >
                  <Wallet size={14} aria-hidden="true" />
                  <span>Finance &amp; Ledgers</span>
                </Button>
              )}
              {canManageUsers && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('/staff/admin/users')}
                >
                  <Users size={14} aria-hidden="true" />
                  <span>User Accounts</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => onNavigate('/staff/security')}>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Account Security</span>
              </Button>
            </div>
          </PortalCard>
        </div>
      </div>
    </div>
  );
}

export default RedesignedStaffDashboard;
