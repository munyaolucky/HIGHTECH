import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <header className="ht-page-header">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="ht-breadcrumbs">
            <ol className="flex flex-wrap items-center gap-1.5 list-none m-0 p-0">
              {breadcrumbs.map((bc, idx) => (
                <li key={bc.label} className="inline-flex items-center gap-1.5">
                  {idx > 0 && (
                    <ChevronRight size={13} aria-hidden="true" className="text-[var(--ht-text-subtle)]" />
                  )}
                  {bc.href ? (
                    <a href={bc.href} className="hover:underline text-[var(--ht-accent-text)]">
                      {bc.label}
                    </a>
                  ) : (
                    <span>{bc.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="ht-page-header__title text-balance">{title}</h1>
        {description && <p className="ht-page-header__desc">{description}</p>}
      </div>
      {actions && <div className="ht-page-header__actions">{actions}</div>}
    </header>
  );
}
