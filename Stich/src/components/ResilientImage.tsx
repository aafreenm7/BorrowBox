import React, { useState } from 'react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackText?: string;
  fallbackClassName?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackIcon = 'inventory_2',
  fallbackText,
  fallbackClassName = 'bg-gradient-to-br from-surface-container-low via-surface-container to-surface-container-high text-secondary',
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center select-none ${fallbackClassName} ${className}`}
      >
        {fallbackText ? (
          <span className="font-bold tracking-tight text-sm">{fallbackText}</span>
        ) : (
          <span className="material-symbols-outlined text-[24px] opacity-80">
            {fallbackIcon}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
