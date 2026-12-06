export interface SkeletonProps {
  widthClass?: string;
  heightClass?: string;
  circle?: boolean;
  className?: string;
}

export function Skeleton({
  widthClass = 'w-full',
  heightClass = 'h-4',
  circle = false,
  className = '',
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`hitech-skeleton ${widthClass} ${heightClass} ${
        circle ? 'rounded-full' : 'rounded-lg'
      } ${className}`.trim()}
    />
  );
}
