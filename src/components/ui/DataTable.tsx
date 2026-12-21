import React from 'react';
import { EmptyState } from './EmptyState';
import { SkeletonTable } from './StudentSkeletons';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  mobileHidden?: boolean;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  responsive?: boolean;
  onRowClick?: (row: T) => void;
}

const ALIGN_CLASS: Record<'left' | 'center' | 'right', string> = {
  left: 'ht-align-left',
  center: 'ht-align-center',
  right: 'ht-align-right',
};

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Adjust your filters or create a new record.',
  responsive = true,
  onRowClick,
}: DataTableProps<T>) {
  if (loading) {
    return <SkeletonTable rows={4} columns={columns.length >= 5 ? 5 : columns.length === 4 ? 4 : 3} />;
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className={`ht-table-wrap ${responsive ? 'ht-table-wrap--stacked' : ''}`.trim()}>
      <table className={`ht-table ${responsive ? 'ht-table--stacked' : ''}`.trim()}>
        <caption className="ht-sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`${ALIGN_CLASS[c.align ?? 'left']} ${c.mobileHidden ? 'ht-mobile-hide' : ''}`.trim()}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              className={onRowClick ? 'ht-table__row--clickable' : undefined}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.header}
                  className={`${ALIGN_CLASS[c.align ?? 'left']} ${c.mobileHidden ? 'ht-mobile-hide' : ''}`.trim()}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
