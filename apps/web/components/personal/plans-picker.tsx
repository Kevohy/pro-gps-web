"use client";

import { useState } from "react";
import { Check, ChevronDown, Pointer } from "lucide-react";
import { plans } from "@/lib/personal";
import { PlanCard } from "@/components/personal/plan-card";

export function PlansPicker() {
  const [active, setActive] = useState(plans[0].id);

  return (
    <div className="reveal mt-6 sm:mt-8">
      <div className="mx-auto max-w-xl lg:hidden">
        <p className="flex items-center justify-center gap-2 text-[15px] font-semibold text-ink">
          <Pointer className="h-5 w-5 text-accent" aria-hidden />
          Tap a package to see what you get
        </p>
        <div role="tablist" aria-label="Choose a package" className="mt-3 grid grid-cols-3 gap-2 min-[400px]:gap-2.5">
          {plans.map((p) => {
            const on = p.id === active;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                id={`tab-${p.id}`}
                aria-selected={on}
                aria-controls={`plan-${p.id}`}
                onClick={() => setActive(p.id)}
                className={`relative flex min-h-[92px] flex-col items-center justify-center rounded-2xl border-2 px-1 pt-3 pb-2.5 leading-tight transition-all active:scale-95 ${
                  on
                    ? "border-brand bg-brand text-navy shadow-[0_12px_28px_-12px_rgba(241,141,29,0.75)]"
                    : "border-line bg-panel text-ink shadow-sm hover:border-brand/60"
                }`}
              >
                {p.popular && (
                  <span
                    className={`absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      on ? "bg-navy text-white" : "bg-brand text-navy"
                    }`}
                  >
                    Popular
                  </span>
                )}
                <span
                  aria-hidden
                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                    on ? "border-navy bg-navy text-white" : "border-muted bg-panel"
                  }`}
                >
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
                </span>
                <span className="mt-1.5 text-[15px] font-bold min-[400px]:text-base">{p.name}</span>
                <span className={`mt-0.5 text-[13px] font-medium ${on ? "text-navy" : "text-copy"}`}>
                  KSh {p.price}
                </span>
              </button>
            );
          })}
        </div>
        <div aria-hidden className="mt-3 grid grid-cols-3 gap-2 min-[400px]:gap-2.5">
          {plans.map((p) => (
            <span key={p.id} className="flex justify-center">
              {p.id === active && (
                <ChevronDown className="h-6 w-6 animate-bounce text-accent motion-reduce:animate-none" />
              )}
            </span>
          ))}
        </div>
      </div>

      <ul className="mt-4 grid gap-6 md:mx-auto md:max-w-xl lg:mt-0 lg:max-w-none lg:grid-cols-3">
        {plans.map((p) => (
          <li
            key={p.id}
            id={`plan-${p.id}`}
            role="tabpanel"
            aria-labelledby={`tab-${p.id}`}
            className={`${p.id === active ? "block" : "hidden"} lg:block`}
          >
            <PlanCard plan={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
