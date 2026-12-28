import React from 'react';

interface GoldSparkButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

const SPARK_OFFSETS = [
  { top: '12%', left: '14%', sx: '-16px', sy: '-18px' },
  { top: '8%', left: '52%', sx: '6px', sy: '-20px' },
  { top: '18%', right: '12%', sx: '18px', sy: '-15px' },
  { bottom: '16%', left: '18%', sx: '-18px', sy: '14px' },
  { bottom: '10%', left: '62%', sx: '8px', sy: '18px' },
  { bottom: '18%', right: '10%', sx: '19px', sy: '12px' },
] as const;

export const GoldSparkButton: React.FC<GoldSparkButtonProps> = ({
  children,
  className = '',
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      className={`gold-spark-btn group hover:shadow-[0_0_24px_rgba(216,180,122,0.28)] ${className}`}
      {...rest}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        {SPARK_OFFSETS.map((sp, idx) => (
          <span
            key={idx}
            className="gold-spark-dot"
            style={
              {
                top: 'top' in sp ? sp.top : undefined,
                bottom: 'bottom' in sp ? sp.bottom : undefined,
                left: 'left' in sp ? sp.left : undefined,
                right: 'right' in sp ? sp.right : undefined,
                '--sx': sp.sx,
                '--sy': sp.sy,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
      <span className="relative z-10 inline-flex items-center justify-center gap-2.5 w-full">
        {children}
      </span>
    </button>
  );
};
