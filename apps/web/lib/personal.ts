import { contact } from "@/lib/site";

/** WhatsApp link with a pre-filled message. */
export const whatsapp = (message: string) =>
  `${contact.whatsappHref}?text=${encodeURIComponent(message)}`;

export type Plan = {
  id: string;
  name: string;
  tagline: string;
  summary: string;
  price: string;
  was?: string;
  popular?: boolean;
  specs: { label: string; value: string }[];
  features: string[];
  notIncluded: string[];
};

const baseFeatures = [
  "Free mobile app (Android & iOS)",
  "Real-time live tracking",
  "Remote engine cut-off",
  "Engine on/off alerts",
  "Historical route playback",
  "Geo-fence alerts",
  "Mileage & reports",
  "Multi-phone family access",
  "Offline data storage",
  "24/7 technical support",
];

export const plans: Plan[] = [
  {
    id: "basic",
    name: "Basic",
    tagline: "Everyday security",
    summary: "Essential GPS tracking for daily vehicle monitoring and security. Great for personal car owners.",
    price: "6,999",
    was: "8,000",
    specs: [
      { label: "Airtime", value: "KSh 30 / month" },
      { label: "Yearly renewal", value: "KSh 1,000" },
      { label: "Installation", value: "Free" },
    ],
    features: baseFeatures,
    notIncluded: ["Audio / voice monitoring", "SOS panic button"],
  },
  {
    id: "standard",
    name: "Standard",
    tagline: "Best value",
    summary: "A smarter plan with no SIM airtime to load. Great value for most customers.",
    price: "8,999",
    was: "10,000",
    specs: [
      { label: "Airtime", value: "Not required" },
      { label: "Yearly renewal", value: "KSh 2,000" },
      { label: "Installation", value: "Free" },
    ],
    features: baseFeatures,
    notIncluded: ["Audio / voice monitoring", "SOS panic button"],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "Complete protection",
    summary: "The complete Protrack experience with SOS panic button, voice monitoring and fuel & power cut-off. No yearly renewal.",
    price: "12,000",
    was: "15,000",
    popular: true,
    specs: [
      { label: "Airtime", value: "KSh 30 / month" },
      { label: "Yearly renewal", value: "None" },
      { label: "Installation", value: "Free" },
    ],
    features: [
      "Free mobile app (Android & iOS)",
      "Real-time live tracking",
      "Remote engine, fuel & power cut-off",
      "Engine on/off alerts",
      "Historical route playback",
      "Geo-fence alerts",
      "Mileage & reports",
      "Multi-phone family access",
      "Offline data storage",
      "24/7 technical support",
      "Audio / voice monitoring",
      "SOS panic button",
    ],
    notIncluded: [],
  },
];

export const advantages = [
  {
    icon: "/icons/sports-medal.svg",
    tint: "bg-amber-50 ring-amber-100",
    title: "Stable quality, 15 years",
    body: "Over 15 years of GPS tracking expertise in Kenya and East Africa. Proven, durable products tested for maximum performance.",
  },
  {
    icon: "/icons/mobile-phone.svg",
    tint: "bg-violet-50 ring-violet-100",
    title: "Free mobile app",
    body: "Track your vehicle live from anywhere with our free, easy-to-use app for Android and iPhone, at no extra cost.",
  },
  {
    icon: "/icons/page-facing-up.svg",
    tint: "bg-sky-50 ring-sky-100",
    title: "Official installation certificate",
    body: "Receive an official GPS tracker installation certificate you can present to your insurance company.",
  },
  {
    icon: "/icons/glowing-star.svg",
    tint: "bg-orange-50 ring-orange-100",
    title: "Trusted across Kenya",
    body: "With 3M+ devices deployed and 15 years in business, Protrack GPS is a name vehicle owners rely on.",
  },
];

export const steps = [
  {
    icon: "/icons/automobile.svg",
    tint: "bg-rose-50 ring-rose-100",
    title: "Choose your plan",
    body: "Pick the package that fits your vehicle and budget. Vehicle security starts with the right choice.",
  },
  {
    icon: "/icons/spiral-calendar.svg",
    tint: "bg-sky-50 ring-sky-100",
    title: "Pick a date, time and location",
    body: "Contact our team to book. A qualified technician comes to your home, office or any location in Kenya. Installation is free and takes about 30 to 45 minutes.",
  },
  {
    icon: "/icons/person-relaxing.svg",
    tint: "bg-orange-50 ring-orange-100",
    title: "Track anytime, anywhere",
    body: "Monitor your vehicle live on your phone or laptop with the free Protrack app, from anywhere in the world, 24/7.",
  },
];
