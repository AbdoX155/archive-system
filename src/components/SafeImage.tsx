import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

export function SafeImage({
  src,
  alt,
  fallbackTitle,
  className = 'w-full h-full object-cover',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-slate-100 via-slate-200/70 to-slate-100 flex flex-col items-center justify-center gap-3 p-6 text-slate-600 ${className}`}
      >
        <Wrench className="w-7 h-7 text-slate-500" strokeWidth={1.5} />
        <span className="text-sm font-medium text-center">{fallbackTitle}</span>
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
