import Image from "next/image";
import {
  BatteryFull,
  Bike,
  BellRing,
  Cable,
  Camera,
  Car,
  Droplets,
  Magnet,
  Map,
  Mic,
  Navigation,
  Plug,
  PlugZap,
  Power,
  PersonStanding,
  Signal,
  Siren,
  Smartphone,
  Truck,
  Video,
  type LucideProps,
} from "lucide-react";
import { availabilityText, categoryName, featureLabels } from "@/lib/shop/categories";
import { formatKsh } from "@/lib/shop/catalog";
import type { Availability, Badge, CategoryId, FeatureId, Product } from "@/lib/shop/types";

/** Lucide has no SIM card icon in this version. */
export function SimIcon(props: LucideProps) {
  const { size = 24, strokeWidth = 2, className } = props;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <rect x="8" y="11" width="8" height="7" rx="1" />
      <path d="M12 11v7M8 14.5h8" />
    </svg>
  );
}

const categoryIcons: Record<CategoryId, (p: LucideProps) => React.ReactNode> = {
  vehicle: (p) => <Car {...p} />,
  personal: (p) => <PersonStanding {...p} />,
  magnetic: (p) => <Magnet {...p} />,
  motorcycle: (p) => <Bike {...p} />,
  obd: (p) => <PlugZap {...p} />,
  fleet: (p) => <Truck {...p} />,
  dashcam: (p) => <Video {...p} />,
  sim: (p) => <SimIcon {...p} />,
  accessories: (p) => <Cable {...p} />,
  alarm: (p) => <BellRing {...p} />,
};

export const CategoryIcon = ({ id, ...p }: { id: CategoryId } & LucideProps) => categoryIcons[id]({ "aria-hidden": true, ...p });

const featureIcons: Record<FeatureId, (p: LucideProps) => React.ReactNode> = {
  "4g": (p) => <Signal {...p} />,
  live: (p) => <Navigation {...p} />,
  cutoff: (p) => <Power {...p} />,
  app: (p) => <Smartphone {...p} />,
  geofence: (p) => <Map {...p} />,
  sos: (p) => <Siren {...p} />,
  voice: (p) => <Mic {...p} />,
  wired: (p) => <Cable {...p} />,
  plug: (p) => <Plug {...p} />,
  battery: (p) => <BatteryFull {...p} />,
  waterproof: (p) => <Droplets {...p} />,
  camera: (p) => <Camera {...p} />,
};

export const FeatureIcon = ({ id, ...p }: { id: FeatureId } & LucideProps) => featureIcons[id]({ "aria-hidden": true, ...p });

export function FeatureList({ features, max = 3, className = "" }: { features: FeatureId[]; max?: number; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-3 gap-y-1.5 text-[13px] text-copy ${className}`}>
      {features.slice(0, max).map((f) => (
        <li key={f} className="inline-flex items-center gap-1.5">
          <FeatureIcon id={f} size={15} className="text-accent" />
          {featureLabels[f]}
        </li>
      ))}
    </ul>
  );
}

/** Product photo on a soft panel, or a labelled placeholder while photography is pending. */
export function ProductMedia({
  product,
  index = 0,
  sizes,
  priority,
  className = "",
  compact,
}: {
  product: Product;
  index?: number;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** Small thumbnail: icon only, no caption. */
  compact?: boolean;
}) {
  const img = product.images[index];
  return (
    <div className={`relative overflow-hidden bg-surface ${img ? "photo-tile" : ""} ${className}`}>
      {img ? (
        <Image
          src={img.src}
          alt={img.alt}
          fill
          sizes={sizes}
          priority={priority}
          className={img.fit === "cover" ? `object-cover ${img.focus ?? ""}` : "object-contain p-[8%] mix-blend-multiply"}
        />
      ) : compact ? (
        <div className="absolute inset-0 grid place-items-center text-accent">
          <CategoryIcon id={product.category} className="h-1/2 w-1/2" strokeWidth={1.6} />
          <span className="sr-only">No photo yet for {product.name}</span>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
          <span className="grid h-[38%] max-h-24 min-h-14 aspect-square place-items-center rounded-full bg-brand-50 text-accent ring-1 ring-brand-100">
            <CategoryIcon id={product.category} className="h-1/2 w-1/2" strokeWidth={1.6} />
          </span>
          <span className="text-xs font-medium text-muted">Photo coming soon</span>
          <span className="sr-only">No photo yet for {product.name}</span>
        </div>
      )}
    </div>
  );
}

export function Price({ product, extra = 0, size = "md" }: { product: Product; extra?: number; size?: "md" | "lg" }) {
  if (product.price === undefined)
    return <p className={`font-semibold text-ink ${size === "lg" ? "text-2xl" : "text-base"}`}>Price on request</p>;
  const now = product.price + extra;
  const was = product.was ? product.was + extra : undefined;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`font-bold tracking-tight text-ink ${size === "lg" ? "text-[clamp(1.6rem,5vw,2rem)]" : "text-lg sm:text-xl"}`}>
        {formatKsh(now)}
      </span>
      {was && (
        <>
          <span className="text-sm text-muted line-through">
            <span className="sr-only">Was </span>
            {formatKsh(was)}
          </span>
          <span className="rounded-md bg-ok-bg px-1.5 py-0.5 text-xs font-semibold text-ok">
            Save {formatKsh(was - now)}
          </span>
        </>
      )}
    </p>
  );
}

const dot: Record<Availability, string> = {
  available: "bg-emerald-500",
  low: "bg-amber-500",
  out: "bg-rose-500",
  "on-request": "bg-sky-500",
};

export function AvailabilityTag({ value, className = "" }: { value: Availability; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-1.5 text-[13px] font-medium text-copy ${className}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot[value]}`} aria-hidden />
      {availabilityText[value]}
    </p>
  );
}

const badgeText: Record<Badge, string> = {
  "most-popular": "Most popular",
  "best-seller": "Best seller",
  new: "New",
  offer: "Special offer",
};

export function BadgeTag({ badge }: { badge: Badge }) {
  return (
    <span className="max-w-full truncate rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-navy shadow-sm sm:px-2.5 sm:py-1 sm:text-[11px]">
      {badgeText[badge]}
    </span>
  );
}

export function DemoTag({ className = "" }: { className?: string }) {
  return (
    <span
      title="Price, stock and specifications are demonstration data for local review"
      className={`whitespace-nowrap rounded-full border border-dashed border-muted/60 bg-panel/90 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted ${className}`}
    >
      Demo data
    </span>
  );
}

export const productTitle = (p: Product) => (p.model ? `${p.model} ${p.name}` : p.name);
export const categoryLabel = (p: Product) => categoryName(p.category);
