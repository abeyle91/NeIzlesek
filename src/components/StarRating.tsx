"use client";

export function StarRating({ score10, size = 18 }: { score10: number; size?: number }) {
  const rating5 = Math.max(0, Math.min(5, Number(score10 || 0) / 2));
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${score10} / 10 yıldız`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = rating5 >= i ? 100 : rating5 >= i - 0.5 ? 50 : 0;
        const gradId = `sr-${i}-${Math.round(score10 * 10)}-${size}`;
        if (fill === 100) {
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" strokeWidth="1.5">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          );
        }
        if (fill === 50) {
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24">
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="50%" stopColor="transparent" />
                </linearGradient>
              </defs>
              <path
                d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                fill={`url(#${gradId})`}
                stroke="#f59e0b"
                strokeWidth="1.5"
              />
            </svg>
          );
        }
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="1.5">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        );
      })}
    </div>
  );
}
