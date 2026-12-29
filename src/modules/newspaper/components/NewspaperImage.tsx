import React, { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface NewspaperImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const NewspaperImage: React.FC<NewspaperImageProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#f5ebdd] dark:bg-[#13223a] text-[#102d50]/55 dark:text-slate-400 border border-[#102d50]/10 dark:border-slate-700 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
        <span className="font-editorial text-xs tracking-wide uppercase">HIGHTECH TIMES</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
