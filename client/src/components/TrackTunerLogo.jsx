import React from 'react';

export default function TrackTunerLogo({ size = 42, className = '' }) {
  return (
    <div className={`tracktuner-logo ${className}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 4px 10px rgba(37, 99, 235, 0.25))' }}
      >
        <rect width="100" height="100" rx="24" fill="url(#logoGrad)" />
        
        {/* Location Pin Background Outline */}
        <path
          d="M50 18 C37.8 18 28 27.8 28 40 C28 56.5 50 80 50 80 C50 80 72 56.5 72 40 C72 27.8 62.2 18 50 18 Z"
          fill="#FFFFFF"
          fillOpacity="0.18"
          stroke="#FFFFFF"
          strokeWidth="3"
        />

        {/* Modern Bus Silhouette Inside Pin */}
        <rect x="36" y="32" width="28" height="30" rx="6" fill="#FFFFFF" />
        {/* Windshield */}
        <rect x="40" y="36" width="20" height="9" rx="3" fill="#1E3A8A" />
        {/* Bus Lights */}
        <circle cx="41" cy="56" r="2.5" fill="#F59E0B" />
        <circle cx="59" cy="56" r="2.5" fill="#F59E0B" />
        {/* Wheels */}
        <circle cx="42" cy="62" r="3.5" fill="#0F172A" />
        <circle cx="58" cy="62" r="3.5" fill="#0F172A" />

        {/* Pulse Dot on Pin Head */}
        <circle cx="50" cy="25" r="3.5" fill="#10B981" />

        <defs>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1E40AF" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
        </defs>
      </svg>
      <div>
        <span style={{ fontSize: size * 0.55, fontWeight: 800, color: '#0F172A', tracking: '-0.5px', lineHeight: 1 }}>
          Track<span style={{ color: '#2563EB' }}>Tuner</span>
        </span>
      </div>
    </div>
  );
}
