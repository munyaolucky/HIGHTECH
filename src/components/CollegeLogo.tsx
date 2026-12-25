import React from 'react';

export const COLLEGE_LOGO_SRC =
  '/assets/aistudio/Copy_of_Hightech_Graduation_Party_Invitation__Edited__e2aeb36c.png';
export const COLLEGE_NAME = 'HIGHTECH INTERNATIONAL COLLEGE';
export const COLLEGE_SHORT_NAME = 'Hightech International College';

interface CollegeLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<NonNullable<CollegeLogoProps['size']>, string> = {
  xs: 'h-8 w-10 p-1 rounded-md',
  sm: 'h-9 w-12 p-1 rounded-lg',
  md: 'h-11 w-14 p-1.5 rounded-lg',
  lg: 'h-14 w-20 p-1.5 rounded-xl',
  xl: 'h-20 w-28 p-2 rounded-2xl',
};

export default function CollegeLogo({
  size = 'md',
  className = '',
  alt = `${COLLEGE_NAME} Logo`,
}: CollegeLogoProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-white border border-slate-200/80 shadow-sm overflow-hidden ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={COLLEGE_LOGO_SRC}
        alt={alt}
        className="h-full w-full object-contain"
        draggable={false}
      />
    </span>
  );
}
