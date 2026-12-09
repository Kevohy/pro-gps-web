import { whatsapp } from "@/lib/personal";

export const simBenefits = [
  {
    key: "coverage",
    title: "Global coverage",
    body: "Wherever your devices are, our IoT SIM cards roam automatically between networks for stable connectivity.",
  },
  {
    key: "cost",
    title: "Cost-effective",
    body: "Competitive data plans lower your running costs and make your GPS tracking service more profitable.",
  },
  {
    key: "flexible",
    title: "Flexible plans",
    body: "Choose data plans that match your real usage, for any type of device or application.",
  },
] as const;

/** Photo slots. Set a path once the photo is uploaded (1200 x 800). */
export const simApplications = [
  {
    image: null as string | null,
    icon: "/icons/delivery-truck.svg",
    tint: "bg-amber-50",
    title: "Logistics and transportation",
    body: "Keep every delivery van and parcel connected from the warehouse to the customer's door.",
  },
  {
    image: null as string | null,
    icon: "/icons/articulated-lorry.svg",
    tint: "bg-sky-50",
    title: "Fleet management",
    body: "Reliable data for trucks and buses on long routes, across borders and in remote areas.",
  },
  {
    image: null as string | null,
    icon: "/icons/package.svg",
    tint: "bg-rose-50",
    title: "Asset tracking",
    body: "Track rental cars, machinery and valuable goods with low-power, always-on connectivity.",
  },
];

export const brandSteps = [
  {
    icon: "/icons/incoming-envelope.svg",
    tint: "bg-sky-50 ring-sky-100",
    title: "Send your requirements",
    body: "Share what you need through WhatsApp or email and we will respond as soon as possible.",
  },
  {
    icon: "/icons/speech-balloon.svg",
    tint: "bg-amber-50 ring-amber-100",
    title: "Agree on the details",
    body: "Our team works through the branding, quantities, timelines and delivery with you.",
  },
  {
    icon: "/icons/check-mark-button.svg",
    tint: "bg-emerald-50 ring-emerald-100",
    title: "Receive your branded SIMs",
    body: "We share a sample for your review and finish the order based on your feedback.",
  },
];

export const simFaqs = [
  {
    q: "How is an IoT SIM card different from a regular SIM card?",
    a: "An IoT SIM card is designed for connected devices such as GPS trackers. It uses less power, is more secure and is built to stay online for long periods, which makes it a better fit for devices that run all day.",
  },
  {
    q: "What can IoT SIM cards be used for?",
    a: "They work in GPS trackers, dashcams, telematics units, smart meters, POS machines and other connected devices that need a small, steady amount of mobile data.",
  },
  {
    q: "Why should I use an IoT SIM card instead of a regular one?",
    a: "IoT SIM cards can switch between networks for better coverage, come with data plans sized for devices and are managed in bulk, so you spend less time topping up and fixing offline trackers.",
  },
  {
    q: "How is the cost of IoT SIM cards calculated?",
    a: "The price depends on the data plan, the countries where the SIM will be used and the number of cards you order. Contact us with your needs and we will send you a quote.",
  },
  {
    q: "How do I check data usage or recharge my IoT SIM card?",
    a: "Your account manager will show you how to check usage and recharge your cards. If you bought through a dealer, contact your supplier for help.",
  },
];

export const simQuote = whatsapp(
  "Hi Protrack GPS, I'd like a quote for IoT SIM cards.",
);
export const simBrand = whatsapp(
  "Hi Protrack GPS, I'd like to order IoT SIM cards with my own brand.",
);
