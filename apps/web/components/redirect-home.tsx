"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Counts down and then sends the visitor to the homepage. */
export function RedirectHome({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) {
      router.replace("/");
      return;
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left, router]);

  return (
    <p
      className="mt-4 flex items-center gap-3 text-[15px] text-black"
      aria-live="polite"
    >
      <span className="relative flex h-9 w-9 items-center justify-center">
        <svg
          viewBox="0 0 36 36"
          className="absolute inset-0 -rotate-90"
          aria-hidden
        >
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="#e7e8ea"
            strokeWidth="3"
          />
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="#FF9300"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={94.25}
            strokeDashoffset={94.25 * (1 - left / seconds)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <span className="relative text-sm font-bold text-ink">
          {Math.max(left, 0)}
        </span>
      </span>
      Taking you to the homepage in {Math.max(left, 0)} second
      {left === 1 ? "" : "s"}.
    </p>
  );
}
