import type { ReactNode } from 'react';
import { PortalEmptyState } from './PortalEmptyState';

export interface PortalTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
  mobileHidden?: boolean;
}

export interface PortalResponsiveTableProps<T> {
  columns: readonly PortalTableColumn<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
  caption?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  className?: string;
}

const ALIGN_CLASS: Record<'left' | 'center' | 'right', string> = {
  left: 'ht-align-left',
  center: 'ht-align-center',
  right: 'ht-align-right',
};

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button, a, input, select, textarea, label, [role="button"]'));
}

export function PortalResponsiveTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRowClick,
  className = '',
}: PortalResponsiveTableProps<T>) {
  if (rows.length === 0) {
    return (
      <PortalEmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className={`ht-table-wrap ht-table-wrap--stacked ${className}`.trim()}>
      <table className="ht-table ht-table--stacked tabular-nums">
        {caption && <caption className="ht-sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`${ALIGN_CLASS[column.align ?? 'left']} ${column.mobileHidden ? 'ht-mobile-hide' : ''} ${column.className ?? ''}`.trim()}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              onClick={
                onRowClick
                  ? (event) => {
                      if (isInteractiveTarget(event.target)) return;
                      onRowClick(row);
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={
                onRowClick
                  ? (event) => {
                      if (isInteractiveTarget(event.target)) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              className={onRowClick ? 'ht-table__row--clickable cursor-pointer' : undefined}
            >
              {columns.map((column) => {
                const rawValue = column.render
                  ? column.render(row)
                  : (row as Record<string, ReactNode>)[column.key];

                return (
                  <td
                    key={column.key}
                    data-label={column.header}
                    className={`${ALIGN_CLASS[column.align ?? 'left']} ${column.mobileHidden ? 'ht-mobile-hide' : ''} ${column.className ?? ''}`.trim()}
                  >
                    <span className="min-w-0 break-words">{rawValue ?? '—'}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default PortalResponsiveTable;
