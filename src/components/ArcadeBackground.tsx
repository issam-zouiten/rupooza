'use client';

export function ArcadeBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 28%, #4716C8 0%, #230B68 52%, #0D042B 100%)',
      }}
    >
      {/* Subtle Quiz Blitz 16-ray sunburst */}
      <div
        className="sunburst-spin absolute left-1/2 top-[34%] h-[220vmax] w-[220vmax] opacity-75"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(0, 229, 255, 0.045) 0deg 11.25deg, rgba(255, 30, 142, 0.04) 11.25deg 22.5deg)',
        }}
      />

      {/* Precision studio dot-matrix grid overlay */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.22) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Ambient vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 38%, rgba(8, 3, 28, 0.72) 100%)',
        }}
      />
    </div>
  );
}
