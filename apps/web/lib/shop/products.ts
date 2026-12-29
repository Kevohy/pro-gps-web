import { plans } from "@/lib/personal";
import type { Faq, Product, ProductImage } from "@/lib/shop/types";

/*
 * Product catalogue for the shop.
 *
 * The three car tracker packages published on the Personal Tracking page:
 * prices, discounts, airtime, renewal, free installation and features.
 */

const toKsh = (s: string) => Number(s.replace(/,/g, ""));

const packageImages = (name: string): ProductImage[] => [
  {
    src: "/slides/hero-devices-v2.webp",
    alt: `${name}: Protrack app on a phone, a Protrack M2M SIM card and a wired GPS tracker`,
    width: 934,
    height: 1400,
  },
  {
    src: "/images/protrack-app-tracking-v2.webp",
    alt: "Protrack app showing a tracked vehicle on a live map",
    width: 736,
    height: 1489,
  },
];

const packageFaqs: Faq[] = [
  {
    q: "How long does installation take?",
    a: "A qualified technician comes to your home, office or any location in Kenya. Installation is free and takes about 30 to 45 minutes.",
  },
  {
    q: "Is the tracking app free?",
    a: "Yes. Track your vehicle live on your phone or laptop with the free Protrack app for Android and iPhone.",
  },
  {
    q: "Will I get a certificate for my insurer?",
    a: "Yes. You receive an official GPS tracker installation certificate you can present to your insurance company.",
  },
];

const warrantyTbc = "Warranty terms are confirmed by our team with your order.";
const deliveryKenya = "Delivered and installed at your home, office or any location in Kenya.";

const packageProducts: Product[] = plans.map((p, i) => {
  const airtime = p.specs.find((s) => s.label === "Airtime")?.value ?? "";
  const renewal = p.specs.find((s) => s.label === "Yearly renewal")?.value ?? "";
  const name = `${p.name} GPS Tracker`;
  return {
    slug: `${p.id}-gps-tracker`,
    name,
    category: "vehicle",
    summary: p.summary,
    description: `${p.summary} Includes free professional installation, the free Protrack app for Android and iPhone, and 24/7 technical support.`,
    price: toKsh(p.price),
    was: p.was ? toKsh(p.was) : undefined,
    availability: "available",
    badge: p.popular ? "most-popular" : undefined,
    features:
      p.id === "premium"
        ? ["live", "cutoff", "app", "geofence", "sos", "voice", "wired"]
        : ["live", "cutoff", "app", "geofence", "wired"],
    highlights: p.features.slice(0, 6),
    // Basic leads with the app screen so the three package cards are easy to tell apart.
    images: p.id === "basic" ? [...packageImages(name)].reverse() : packageImages(name),
    specs: [
      ...p.specs,
      ...p.features.map((f) => ({ label: f, value: "Included" })),
      ...p.notIncluded.map((f) => ({ label: f, value: "Not included" })),
    ],
    compare: {
      realtime: true,
      immobiliser: true,
      installation: "Free professional installation",
      subscription: `Airtime: ${airtime}. Yearly renewal: ${renewal}`,
      warranty: "Confirmed with order",
    },
    included: [
      "GPS tracker, installed by a Protrack technician",
      "Free Protrack app for Android and iPhone",
      "Official installation certificate for your insurer",
      "24/7 technical support",
    ],
    installation: "Free. A qualified technician fits the tracker at your location in about 30 to 45 minutes.",
    delivery: deliveryKenya,
    warranty: warrantyTbc,
    renewal: `Airtime ${airtime}. Yearly renewal ${renewal}.`,
    faqs: packageFaqs,
    listed: 10 + i,
    rank: p.popular ? 1 : i + 2,
    demo: false,
  };
});

/*
 * Motorbike tracker and vehicle alarm. Prices confirmed by Protrack:
 * motorbike tracker KSh 6,999; alarm KSh 5,000, or KSh 5,500 with engine cut-off.
 * Warranty and installation terms are confirmed by the team with the order.
 */
const arrangeInstall = "Our team will call you to arrange installation at a time and place that suits you.";
const arrangeDelivery = "Our team will call you to arrange delivery or fitting anywhere in Kenya.";

const motorbikeTracker: Product = {
  slug: "motorbike-gps-tracker",
  name: "Motorbike GPS Tracker",
  category: "motorcycle",
  summary: "GPS tracking for motorbikes and boda bodas. See where your motorbike is at any time and replay past trips on your phone.",
  description:
    "Protrack trackers keep cars, motorcycles and trucks safe. Fit one to your motorbike or boda boda to see where it is at any time and replay past trips on the free Protrack app for Android and iPhone.",
  price: 6999,
  availability: "available",
  features: ["live", "app"],
  highlights: [
    "See where your motorbike is at any time",
    "Replay past trips on your phone",
    "Free Protrack app for Android and iPhone",
    "Suitable for motorbikes and boda bodas",
  ],
  images: [
    {
      src: "/slides/trackers-bg-v2.webp",
      alt: "Motorbike, truck and car on a Nairobi highway with live tracking details above them",
      width: 1774,
      height: 887,
      fit: "cover",
      focus: "object-[4%_60%]",
    },
  ],
  specs: [],
  compare: { realtime: true, warranty: "Confirmed with order" },
  included: [],
  installation: arrangeInstall,
  delivery: arrangeDelivery,
  warranty: warrantyTbc,
  faqs: [
    { q: "How much does it cost?", a: "The Motorbike GPS Tracker costs KSh 6,999." },
    { q: "Is the tracking app free?", a: "Yes. The Protrack app for Android and iPhone is free to use." },
  ],
  listed: 20,
  rank: 10,
  demo: false,
};

const vehicleAlarm: Product = {
  slug: "vehicle-alarm-system",
  name: "Vehicle Alarm System",
  category: "alarm",
  summary: "Get phone alerts when the engine starts or the car leaves your safe area. Add engine cut-off to stop it remotely.",
  description:
    "Know straight away when something happens to your car. Get alerts on your phone when the engine starts or the car leaves your safe area. Choose the engine cut-off option to also stop the vehicle remotely from the free Protrack app.",
  price: 5000,
  availability: "available",
  features: ["geofence", "app"],
  highlights: [
    "Phone alert when the engine starts",
    "Alert when the car leaves your safe area",
    "Optional engine cut-off to stop the vehicle remotely",
    "Free Protrack app for Android and iPhone",
  ],
  images: [
    {
      src: "/deliver/owner-alarm-v2.webp",
      alt: "Phone showing Engine on and Left safe area alerts with a Stop engine button, over a city road at night",
      width: 1260,
      height: 540,
      fit: "cover",
      focus: "object-[100%_50%]",
    },
  ],
  options: [
    { id: "no-cutoff", label: "Without cut-off", note: "Phone alerts only", delta: 0 },
    { id: "cutoff", label: "With engine cut-off", note: "Also stop the vehicle remotely", delta: 500 },
  ],
  specs: [],
  compare: { warranty: "Confirmed with order" },
  included: [],
  installation: arrangeInstall,
  delivery: arrangeDelivery,
  warranty: warrantyTbc,
  faqs: [
    {
      q: "What is the difference between the two options?",
      a: "Without cut-off (KSh 5,000) you get phone alerts when the engine starts or the car leaves your safe area. With engine cut-off (KSh 5,500) you can also stop the vehicle remotely from the app.",
    },
    { q: "Is the app free?", a: "Yes. The Protrack app for Android and iPhone is free to use." },
  ],
  listed: 21,
  rank: 11,
  demo: false,
};

export const products: Product[] = [...packageProducts, motorbikeTracker, vehicleAlarm];
