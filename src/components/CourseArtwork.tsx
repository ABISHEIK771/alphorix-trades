import React from 'react';

interface CourseArtworkProps {
  thumbnailUrl?: string;
  svgMotif?: string;
  title: string;
  className?: string;
}

export const CourseArtwork: React.FC<CourseArtworkProps> = ({
  thumbnailUrl,
  svgMotif = 'trend-grid',
  title,
  className = 'w-full h-full',
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (thumbnailUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#0A1120] ${className}`}>
        <img
          src={thumbnailUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060911]/80 via-[#060911]/15 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0B1325] via-[#090F1D] to-[#060911] flex items-center justify-center ${className}`}
      aria-label={title}
    >
      <svg
        viewBox="0 0 400 300"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
      >
        <defs>
          <pattern id={`grid-${svgMotif}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
          </pattern>
          <linearGradient id={`em-${svgMotif}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill={`url(#grid-${svgMotif})`} />

        {svgMotif === 'candlestick-anatomy' && (
          <g>
            <line x1="72" y1="70" x2="72" y2="215" stroke="#475569" strokeWidth="2" />
            <rect x="60" y="105" width="24" height="72" rx="2" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
            <line x1="128" y1="95" x2="128" y2="235" stroke="#475569" strokeWidth="2" />
            <rect x="116" y="145" width="24" height="44" rx="2" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
            <line x1="184" y1="125" x2="184" y2="245" stroke="#10B981" strokeWidth="2" />
            <rect x="172" y="142" width="24" height="26" rx="2" fill="#10B981" fillOpacity="0.9" />
            <line x1="240" y1="88" x2="240" y2="205" stroke="#10B981" strokeWidth="2" />
            <rect x="228" y="104" width="24" height="68" rx="2" fill="#10B981" fillOpacity="0.9" />
            <line x1="296" y1="54" x2="296" y2="164" stroke="#E2E8F0" strokeWidth="2" />
            <rect x="284" y="72" width="24" height="62" rx="2" fill="#F8FAFC" fillOpacity="0.92" />
            <line x1="344" y1="45" x2="344" y2="142" stroke="#10B981" strokeWidth="2" />
            <rect x="332" y="56" width="24" height="58" rx="2" fill="#10B981" fillOpacity="0.9" />
            <line x1="36" y1="195" x2="364" y2="195" stroke="#10B981" strokeDasharray="4 4" strokeOpacity="0.45" />
          </g>
        )}

        {svgMotif === 'price-structure' && (
          <g>
            <path
              d="M36 225 L95 162 L138 190 L205 110 L246 142 L318 68 L368 92"
              stroke="#E2E8F0"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="95" y1="162" x2="235" y2="162" stroke="#10B981" strokeDasharray="5 4" strokeWidth="1.5" />
            <line x1="205" y1="110" x2="355" y2="110" stroke="#10B981" strokeDasharray="5 4" strokeWidth="1.5" />
            <rect x="218" y="132" width="70" height="24" rx="3" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeOpacity="0.5" />
            <circle cx="95" cy="162" r="4" fill="#10B981" />
            <circle cx="205" cy="110" r="4" fill="#10B981" />
            <circle cx="318" cy="68" r="5" fill="#F8FAFC" />
          </g>
        )}

        {svgMotif === 'futures-basis' && (
          <g>
            <path d="M40 218 C120 205, 220 140, 360 72" stroke="#64748B" strokeWidth="2" strokeDasharray="5 5" />
            <path d="M40 232 C125 215, 230 162, 360 102" stroke="#10B981" strokeWidth="2.5" />
            <rect x="64" y="218" width="16" height="38" fill="#1E293B" />
            <rect x="116" y="198" width="16" height="58" fill="#1E293B" />
            <rect x="168" y="176" width="16" height="80" fill="#10B981" fillOpacity="0.45" />
            <rect x="220" y="152" width="16" height="104" fill="#10B981" fillOpacity="0.65" />
            <rect x="272" y="128" width="16" height="128" fill="#10B981" fillOpacity="0.85" />
            <rect x="324" y="106" width="16" height="150" fill="#E2E8F0" fillOpacity="0.85" />
          </g>
        )}

        {svgMotif === 'swing-waves' && (
          <g>
            <path
              d="M32 220 C84 220, 108 135, 160 135 C200 135, 212 176, 250 162 C292 146, 314 78, 368 64"
              stroke="#E2E8F0"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M32 238 C100 226, 185 186, 368 112"
              stroke="#10B981"
              strokeWidth="2"
              strokeOpacity="0.8"
            />
            <circle cx="160" cy="135" r="4.5" fill="#E2E8F0" />
            <circle cx="250" cy="162" r="4.5" fill="#10B981" />
            <circle cx="368" cy="64" r="5" fill="#10B981" />
          </g>
        )}

        {svgMotif === 'quant-regime' && (
          <g>
            <circle cx="200" cy="150" r="96" stroke="rgba(148,163,184,0.18)" strokeWidth="1.5" />
            <circle cx="200" cy="150" r="64" stroke="rgba(16,185,129,0.35)" strokeWidth="1.5" />
            <circle cx="200" cy="150" r="32" stroke="rgba(248,250,252,0.45)" strokeWidth="1.5" />
            <path d="M56 205 L112 184 L156 196 L210 128 L266 140 L344 74" stroke="#10B981" strokeWidth="2.5" />
            <path d="M56 180 L112 168 L156 142 L210 156 L266 108 L344 96" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="4 4" />
          </g>
        )}

        {svgMotif === 'risk-shield' && (
          <g>
            <path
              d="M200 46 L296 84 V154 C296 208 254 244 200 262 C146 244 104 208 104 154 V84 L200 46 Z"
              fill="rgba(15,23,42,0.8)"
              stroke="rgba(148,163,184,0.35)"
              strokeWidth="2"
            />
            <path
              d="M200 66 L276 96 V152 C276 194 242 224 200 239 C158 224 124 194 124 152 V96 L200 66 Z"
              stroke="rgba(16,185,129,0.5)"
              strokeWidth="1.5"
            />
            <path d="M148 168 L182 142 L210 158 L254 114" stroke="#10B981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="254" cy="114" r="4.5" fill="#F8FAFC" />
          </g>
        )}

        {!['candlestick-anatomy', 'price-structure', 'futures-basis', 'swing-waves', 'quant-regime', 'risk-shield'].includes(svgMotif) && (
          <g>
            <path d="M40 220 L115 170 L178 190 L256 112 L360 72" stroke={`url(#em-${svgMotif})`} strokeWidth="3" strokeLinecap="round" />
            <circle cx="256" cy="112" r="5" fill="#10B981" />
          </g>
        )}
      </svg>
    </div>
  );
};
