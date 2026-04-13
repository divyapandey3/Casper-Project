import { useEffect, useState, useRef } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);
  const [textVisible, setTextVisible] = useState(false);
  const [subtitleVisible, setSubtitleVisible] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const DURATION = 2500;

  // Animate progress bar with requestAnimationFrame for smoothness
  useEffect(() => {
    startRef.current = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min((elapsed / DURATION) * 100, 100);
      setProgress(pct);

      if (pct < 100) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        // Start fade out
        setFadeOut(true);
        setTimeout(() => onComplete(), 600);
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [onComplete]);

  // Stagger text reveals
  useEffect(() => {
    const t1 = setTimeout(() => setTextVisible(true), 200);
    const t2 = setTimeout(() => setSubtitleVisible(true), 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Generate sparkle particles
  const particles = useRef(
    Array.from({ length: 18 }, (_, i) => ({
      id: i,
      angle: (i / 18) * 360,
      distance: 70 + Math.random() * 50,
      size: 2 + Math.random() * 3,
      delay: Math.random() * 2,
      duration: 1.5 + Math.random() * 1.5,
      color: ['#86BC25', '#0076A8', '#00A3E0', '#86BC25', '#ffffff'][i % 5],
    }))
  ).current;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-500 ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ backgroundColor: '#1D1D1B' }}
    >
      <style>{`
        @keyframes ghostFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-14px); }
        }
        @keyframes ghostGlow {
          0%, 100% { filter: drop-shadow(0 0 12px rgba(134,188,37,0.3)) drop-shadow(0 0 30px rgba(134,188,37,0.1)); }
          50% { filter: drop-shadow(0 0 20px rgba(134,188,37,0.5)) drop-shadow(0 0 50px rgba(134,188,37,0.2)); }
        }
        @keyframes sparkle {
          0%, 100% { opacity: 0; transform: scale(0) translate(0, 0); }
          20% { opacity: 1; transform: scale(1) translate(0, 0); }
          80% { opacity: 0.8; transform: scale(0.8) translate(0, -8px); }
        }
        @keyframes sparkleOrbit {
          0% { opacity: 0; transform: scale(0) rotate(0deg); }
          15% { opacity: 1; transform: scale(1) rotate(0deg); }
          85% { opacity: 0.6; transform: scale(0.6) rotate(40deg); }
          100% { opacity: 0; transform: scale(0) rotate(60deg); }
        }
        @keyframes pulseRing {
          0% { transform: scale(0.8); opacity: 0.4; }
          50% { transform: scale(1.1); opacity: 0.1; }
          100% { transform: scale(0.8); opacity: 0.4; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes barShimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        @keyframes fadeInScale {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {/* Ambient pulse ring behind ghost */}
      <div
        style={{
          position: 'absolute',
          width: 240,
          height: 240,
          borderRadius: '50%',
          border: '1px solid rgba(134,188,37,0.15)',
          animation: 'pulseRing 3s ease-in-out infinite',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          marginTop: -60,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 320,
          height: 320,
          borderRadius: '50%',
          border: '1px solid rgba(0,163,224,0.1)',
          animation: 'pulseRing 3s ease-in-out infinite 0.5s',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          marginTop: -60,
        }}
      />

      {/* Ghost + particles container */}
      <div className="relative" style={{ width: 180, height: 180 }}>
        {/* Sparkle particles */}
        {particles.map((p) => {
          const rad = (p.angle * Math.PI) / 180;
          const x = Math.cos(rad) * p.distance;
          const y = Math.sin(rad) * p.distance;
          return (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: p.size,
                height: p.size,
                marginLeft: x - p.size / 2,
                marginTop: y - p.size / 2,
                borderRadius: '50%',
                backgroundColor: p.color,
                boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
                animation: `sparkleOrbit ${p.duration}s ease-in-out ${p.delay}s infinite`,
                opacity: 0,
              }}
            />
          );
        })}

        {/* Star-shaped sparkles */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i / 6) * 360 + 30;
          const rad = (angle * Math.PI) / 180;
          const dist = 55 + i * 12;
          const x = Math.cos(rad) * dist;
          const y = Math.sin(rad) * dist;
          return (
            <svg
              key={`star-${i}`}
              viewBox="0 0 20 20"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: 8 + i * 1.5,
                height: 8 + i * 1.5,
                marginLeft: x - 5,
                marginTop: y - 5,
                animation: `sparkle ${1.2 + i * 0.3}s ease-in-out ${0.3 + i * 0.35}s infinite`,
                opacity: 0,
              }}
            >
              <path
                d="M10 0 L12 7 L20 10 L12 13 L10 20 L8 13 L0 10 L8 7Z"
                fill={['#86BC25', '#00A3E0', '#ffffff', '#0076A8', '#86BC25', '#00A3E0'][i]}
                opacity={0.9}
              />
            </svg>
          );
        })}

        {/* Ghost image */}
        <div
          style={{
            animation: 'ghostFloat 2.5s ease-in-out infinite, ghostGlow 3s ease-in-out infinite, fadeInScale 0.6s ease-out forwards',
          }}
          className="flex items-center justify-center w-full h-full"
        >
          <img
            src="/casper-ghost.svg"
            alt="Casper Ghost"
            className="w-28 h-28 select-none pointer-events-none"
            draggable={false}
          />
        </div>
      </div>

      {/* Title */}
      <h1
        className="mt-4 font-bold tracking-tight select-none"
        style={{
          fontSize: 48,
          background: 'linear-gradient(135deg, #86BC25 0%, #00A3E0 50%, #0076A8 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          animation: textVisible ? 'slideUp 0.5s ease-out forwards' : undefined,
          opacity: textVisible ? undefined : 0,
          transform: textVisible ? undefined : 'translateY(16px)',
        }}
      >
        Casper
      </h1>

      {/* Subtitle */}
      <p
        className="mt-1 text-sm tracking-widest uppercase select-none"
        style={{
          color: 'rgba(255,255,255,0.5)',
          letterSpacing: '0.25em',
          animation: subtitleVisible ? 'slideUp 0.5s ease-out forwards' : undefined,
          opacity: subtitleVisible ? undefined : 0,
          transform: subtitleVisible ? undefined : 'translateY(16px)',
        }}
      >
        Agentic IT Operations
      </p>

      {/* Loading bar */}
      <div
        className="mt-10 rounded-full overflow-hidden"
        style={{
          width: 240,
          height: 4,
          backgroundColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <div
          className="h-full rounded-full relative overflow-hidden"
          style={{
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #86BC25, #00A3E0)',
            transition: 'width 0.05s linear',
          }}
        >
          {/* Shimmer effect on the bar */}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)',
              animation: 'barShimmer 1.2s ease-in-out infinite',
            }}
          />
        </div>
      </div>

      {/* Percentage */}
      <p
        className="mt-3 text-xs font-mono select-none"
        style={{ color: 'rgba(255,255,255,0.3)' }}
      >
        {Math.round(progress)}%
      </p>
    </div>
  );
}
