'use client';

import { useState } from 'react';
import { getCategoryVisual } from '@/lib/categoryVisuals';
import { cn } from '@/lib/utils';
import type { ProductImage } from '@/types/store';

interface ProductVisualProps {
  images?: ProductImage[];
  categorySlug?: string | null;
  categoryName?: string | null;
  sku: string;
  productName: string;
  className?: string;
  width?: number;
  height?: number;
}

export function ProductVisual({
  images,
  categorySlug,
  categoryName,
  sku,
  productName,
  className,
  width = 400,
  height = 300,
}: ProductVisualProps) {
  const primaryImage = images?.find((img) => !img.deleted_at) ?? images?.[0];
  const [imgFailed, setImgFailed] = useState(false);

  if (primaryImage?.url && !imgFailed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-white dark:bg-slate-900/70 p-2.5">
        <img
          src={primaryImage.url}
          alt={primaryImage.alt ?? productName}
          width={width}
          height={height}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={cn('h-full w-full object-contain', className)}
        />
      </div>
    );
  }

  const visual = getCategoryVisual(categorySlug);
  const Icon = visual.icon;

  return (
    <div
      role="img"
      aria-label={`${productName} (${categoryName ?? 'Electrical'}) photo coming soon`}
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200 dark:from-volt-surface dark:via-volt-card dark:to-volt-navy p-4 select-none',
        className,
      )}
    >
      <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 dark:border-volt-border/80 bg-white/90 dark:bg-volt-navy/70 shadow-sm">
        <Icon className="h-7 w-7" style={{ color: visual.accentHex }} />
      </div>
      <div className="relative z-10 mt-2.5 flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-volt-navy/80 px-2.5 py-0.5 text-[10px] font-mono font-medium text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-volt-border/80">
        <span>{sku}</span>
        <span aria-hidden="true">•</span>
        <span>Photo coming soon</span>
      </div>
    </div>
  );
}
