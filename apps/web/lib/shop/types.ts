/**
 * Shop data types. Product data is kept apart from the pages, so the static
 * catalogue in products.ts can later be swapped for an inventory API
 * without changing the components (see catalog.ts).
 */

export type CategoryId =
  | "vehicle"
  | "personal"
  | "magnetic"
  | "motorcycle"
  | "obd"
  | "fleet"
  | "dashcam"
  | "sim"
  | "accessories"
  | "alarm";

export type Category = {
  id: CategoryId;
  name: string;
  short: string;
};

/** "available" means the product can be ordered; it is not a stock count. */
export type Availability = "available" | "low" | "out" | "on-request";

/** Feature filters. Each maps to an icon and a label in features.ts. */
export type FeatureId =
  | "4g"
  | "live"
  | "cutoff"
  | "app"
  | "geofence"
  | "sos"
  | "voice"
  | "wired"
  | "plug"
  | "battery"
  | "waterproof"
  | "camera";

export type Badge = "most-popular" | "best-seller" | "new" | "offer";

export type ProductImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** "cover" for scene photos that should fill the frame; default shows a product cut-out. */
  fit?: "cover";
  /** Tailwind object-position class used with fit "cover". */
  focus?: string;
};

export type ProductOption = {
  id: string;
  label: string;
  note?: string;
  /** Price change in KSh, added to the product price. */
  delta: number;
};

export type Spec = { label: string; value: string };

/** Rows shown side by side in the comparison table. Missing values show "Not listed". */
export type CompareSpecs = {
  network?: string;
  realtime?: boolean;
  immobiliser?: boolean;
  battery?: string;
  waterproof?: string;
  installation?: string;
  subscription?: string;
  warranty?: string;
};

export type Faq = { q: string; a: string };

export type Product = {
  slug: string;
  name: string;
  /** Model number, when there is one. */
  model?: string;
  category: CategoryId;
  summary: string;
  description: string;
  /** Price in KSh. Undefined means "price on request". */
  price?: number;
  /** Price before discount, only when the discount is real. */
  was?: number;
  availability: Availability;
  /** Optional, only when backed by real product data. */
  badge?: Badge;
  features: FeatureId[];
  highlights: string[];
  /** Empty for products without photography yet: a labelled placeholder is shown. */
  images: ProductImage[];
  options?: ProductOption[];
  specs: Spec[];
  compare: CompareSpecs;
  included: string[];
  installation: string;
  delivery: string;
  warranty: string;
  renewal?: string;
  faqs: Faq[];
  /** Order in the catalogue: lower is listed first. Used for "Newest". */
  listed: number;
  /** Demonstration ranking for "Popularity" sorting until real sales data exists. */
  rank: number;
  /**
   * true when price, stock or specifications are placeholders for local review.
   * These products are clearly labelled on every page.
   */
  demo: boolean;
};

export type CartLine = {
  slug: string;
  qty: number;
  optionId?: string;
};
