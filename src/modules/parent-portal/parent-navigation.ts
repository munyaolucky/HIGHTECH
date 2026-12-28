export interface ParentNavItem {
  id: 'overview' | 'link_student' | 'fees' | 'notifications';
  label: string;
  description: string;
}

export const PARENT_NAVIGATION_ITEMS: ParentNavItem[] = [
  {
    id: 'overview',
    label: 'My Children',
    description: 'Approved student links and permitted progress summaries',
  },
  {
    id: 'link_student',
    label: 'Link a Student',
    description: 'Submit a new guardian or sponsor verification request',
  },
  {
    id: 'fees',
    label: 'Fees & Payments',
    description: 'Authorized fee balances and verified payment records',
  },
  {
    id: 'notifications',
    label: 'Notices',
    description: 'Pending approval statuses and institutional reminders',
  },
];
