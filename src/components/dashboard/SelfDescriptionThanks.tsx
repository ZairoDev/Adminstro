"use client";

import { useEffect, useRef } from "react";
import { BadgeCheck } from "lucide-react";

const HOLD_MS = 6000;

type SelfDescriptionThanksProps = {
  name?: string;
  onFinished: () => void;
};

export function SelfDescriptionThanks({
  name,
  onFinished,
}: SelfDescriptionThanksProps) {
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    const timer = window.setTimeout(() => onFinishedRef.current(), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      aria-label="Introduction saved"
      className="overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-50"
    >
      <style>{`
        @keyframes thanks-pop {
          0% { transform: scale(0.4); opacity: 0; }
          60% { transform: scale(1.12); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes thanks-ring {
          0% { transform: scale(0.6); opacity: 0.7; }
          100% { transform: scale(1.8); opacity: 0; }
        }
        .thanks-badge { animation: thanks-pop 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
        .thanks-ring { animation: thanks-ring 0.9s ease-out 0.1s both; }
        .thanks-bar { animation: thanks-drain linear forwards; }
        @keyframes thanks-drain {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .thanks-badge, .thanks-ring, .thanks-bar { animation: none; }
        }
      `}</style>
      <div className="flex items-center gap-3">
        <div className="relative grid h-11 w-11 shrink-0 place-items-center">
          <span className="thanks-ring absolute inset-0 rounded-full bg-emerald-400/70" />
          <span className="thanks-badge relative grid h-10 w-10 place-items-center rounded-full bg-emerald-500 text-white shadow-sm">
            <BadgeCheck className="h-5 w-5" aria-hidden />
          </span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Introduction saved
          </p>
          <p className="text-sm leading-relaxed">
            {name ? `Thank you, ${name}. ` : "Thank you. "}
            If we feature you on the Zairo website, you will be notified.
          </p>
        </div>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-emerald-200 dark:bg-emerald-900">
        <div
          className="thanks-bar h-full origin-left rounded-full bg-emerald-500"
          style={{ animationDuration: `${HOLD_MS}ms` }}
        />
      </div>
    </section>
  );
}
