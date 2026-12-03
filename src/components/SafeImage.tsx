import React, { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
}

export function SafeImage({ src, alt, className = '', fallbackIcon = 'inventory_2' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-light-surface-container text-light-on-surface-variant p-4 text-center ${className}`}
      >
        <span className="material-symbols-outlined text-[32px] text-light-primary/60 mb-1" aria-hidden="true">
          {fallbackIcon}
        </span>
        <span className="font-label text-label-sm line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
