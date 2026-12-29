import type { Availability, Category, FeatureId } from "@/lib/shop/types";
import { ordersEnabled } from "@/lib/orders/flag";

export const categories: Category[] = [
  { id: "vehicle", name: "Vehicle GPS Trackers", short: "Vehicle" },
  { id: "personal", name: "Personal GPS Trackers", short: "Personal" },
  { id: "magnetic", name: "Magnetic GPS Trackers", short: "Magnetic" },
  { id: "motorcycle", name: "Motorbike GPS Trackers", short: "Motorbike" },
  { id: "obd", name: "OBD GPS Trackers", short: "OBD" },
  { id: "fleet", name: "Fleet Tracking Devices", short: "Fleet" },
  { id: "dashcam", name: "4G Dash Cameras", short: "Dash cams" },
  { id: "sim", name: "IoT SIM Cards", short: "IoT SIMs" },
  { id: "accessories", name: "GPS Accessories", short: "Accessories" },
  { id: "alarm", name: "Vehicle Alarm Systems", short: "Alarm" },
];

export const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "";

export const featureLabels: Record<FeatureId, string> = {
  "4g": "4G network",
  live: "Live tracking",
  cutoff: "Engine cut-off",
  app: "Free mobile app",
  geofence: "Geo-fence alerts",
  sos: "SOS button",
  voice: "Voice monitoring",
  wired: "Hard-wired",
  plug: "Plug and play",
  battery: "Built-in battery",
  waterproof: "Waterproof",
  camera: "Video recording",
};

/** Features offered as filters, in display order. */
export const filterFeatures: FeatureId[] = ["4g", "live", "cutoff", "app", "geofence", "sos", "plug", "battery", "waterproof", "camera"];

export const availabilityText: Record<Availability, string> = {
  available: "Available to order",
  low: "Low stock",
  out: "Out of stock",
  "on-request": "Quoted on request",
};

/** "Shop" menu in the site header (desktop dropdown and phone menu). */
export const shopMenu = [
  { href: "/shop", icon: "/icons/label.svg", title: "All products", sub: "Car trackers, motorbike trackers and alarms" },
  { href: "/booking", icon: "/icons/spiral-calendar.svg", title: "Book Installation", sub: "Choose a date, time and location" },
  // Tracking needs the order backend, so it is listed only while demo mode is on.
  ...(ordersEnabled ? [{ href: "/track-order", icon: "/icons/package.svg", title: "Track My Order", sub: "See where your order is" }] : []),
];
