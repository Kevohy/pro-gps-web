"use client";

import { useRouter } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { shop } from "@/lib/shop/store";

/** Buy now and Add to cart for a shop card. */
export function PackageActions({ slug, name, featured }: { slug: string; name: string; featured?: boolean }) {
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => {
          shop.add(slug, 1, undefined, false);
          router.push("/checkout");
        }}
        className={`inline-flex min-h-12 flex-1 items-center justify-center rounded-xl px-4 text-[15px] font-semibold transition-colors ${
          featured
            ? "bg-brand text-navy shadow-[0_10px_30px_-12px_rgba(241,141,29,0.8)] hover:bg-action-hover"
            : "bg-ink text-page hover:bg-accent hover:text-white"
        }`}
      >
        Buy now
      </button>
      <button
        type="button"
        onClick={() => shop.add(slug)}
        aria-label={`Add ${name} to cart`}
        title="Add to cart"
        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-panel text-ink transition-colors hover:border-brand hover:text-accent"
      >
        <ShoppingCart size={19} aria-hidden />
      </button>
    </div>
  );
}
