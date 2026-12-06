import React from 'react';

export interface CardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  padded?: boolean;
  className?: string;
}

export function Card({
  title,
  subtitle,
  action,
  children,
  padded = true,
  className = '',
}: CardProps) {
  return (
    <section className={`ht-card ${className}`.trim()}>
      {(title || action) && (
        <header className="ht-card__header">
          <div className="min-w-0">
            {title && <h2 className="ht-card__title">{title}</h2>}
            {subtitle && <p className="ht-card__subtitle">{subtitle}</p>}
          </div>
          {action && <div className="ht-card__action">{action}</div>}
        </header>
      )}
      <div className={padded ? 'ht-card__body' : ''}>{children}</div>
    </section>
  );
}
