import React from 'react';

export function NexasLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nextearn-grad-1" x1="6" y1="8" x2="26" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#19e689" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="nextearn-grad-2" x1="22" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="12" fill="#072227" stroke="#15df82" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M12 35V13H18.5L29.5 27.5V13H36V35H29.5L18.5 20.5V35H12Z" fill="url(#nextearn-grad-1)" />
      <path d="M29.5 13H36V35L29.5 27.5V13Z" fill="url(#nextearn-grad-2)" opacity="0.9" />
    </svg>
  );
}

export function CitiMiniBadge({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-full bg-[#0b2545] border-2 border-white/90 flex items-center justify-center shadow-md relative overflow-hidden shrink-0`}
    >
      <svg viewBox="0 0 48 48" className="w-8 h-8" aria-hidden="true">
        <path
          d="M14 20 C20 13, 28 13, 34 20"
          stroke="#ef4444"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <text
          x="24"
          y="31"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="13.5"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          citi
        </text>
      </svg>
    </div>
  );
}
