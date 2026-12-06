import { ImageOff } from 'lucide-react';

export default function ProductImage({ src, alt, className = 'h-56' }) {
  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-hidden bg-white p-3 ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={alt || 'Product image'}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
          <ImageOff className="h-10 w-10" />
          <span className="text-sm font-medium">No photo</span>
        </div>
      )}
    </div>
  );
}
