import React from 'react';

interface BrandLogoProps {
  inverted?: boolean;
  showMark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ inverted = false, showMark = true }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
    {showMark && (
      <svg
        width="24"
        height="24"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="9" fill={inverted ? '#ffffff' : '#0d1520'} />
        <path
          d="M8.5 27L14.5 12H19.5L13.5 27H8.5Z"
          fill={inverted ? '#0d1520' : '#ffffff'}
        />
        <path
          d="M18.5 27L22 18L26 27H31L24.5 12H19.8L13.5 27H18.5Z"
          fill="#1e5eff"
        />
        <circle cx="30.5" cy="14" r="2.2" fill="#d95f23" />
      </svg>
    )}
    <span
      className={`font-display text-lg font-bold tracking-[-0.03em] ${
        inverted ? 'text-white' : 'text-[#0d1520]'
      }`}
    >
      auto<span className="text-[#1e5eff]">Nexus</span>
    </span>
  </span>
);
