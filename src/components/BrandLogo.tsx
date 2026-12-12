import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  showText?: boolean;
}

export const BRAND_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_1.45.10_PM_dc115be1.jpeg';

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showText = true,
}) => {
  const dim = size === 'md' ? 'w-9 h-9' : 'w-8 h-8';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`${dim} rounded-full overflow-hidden bg-white border border-white/15 shrink-0 inline-flex items-center justify-center`}
      >
        <img
          src={BRAND_LOGO_SRC}
          alt="alphorix logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_48.8%] scale-[1.46]"
        />
      </span>
      {showText && (
        <span className="font-display text-lg font-semibold tracking-tight text-white">
          alphorix
        </span>
      )}
    </span>
  );
};
