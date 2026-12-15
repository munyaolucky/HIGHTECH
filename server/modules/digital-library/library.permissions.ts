export const LIBRARY_PERMISSIONS = [
  'library.catalogue.read', 'library.catalogue.create', 'library.catalogue.update', 'library.catalogue.approve',
  'library.copy.manage', 'library.loan.issue', 'library.loan.return', 'library.loan.renew', 'library.loan.view_own', 'library.loan.view_all',
  'library.ebook.read', 'library.ebook.download', 'library.research.submit', 'library.research.review', 'library.research.publish',
  'library.journal.manage', 'library.journal.review', 'library.integrity.review', 'library.reports.view', 'library.settings.manage',
] as const;
