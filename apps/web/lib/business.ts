/**
 * Image slots for the GPS Supplier page.
 * Set a path (e.g. "/images/supplier-monitor.webp") once the photo is uploaded.
 * While a slot is null, a branded placeholder is shown instead.
 */
export const supplierImages = {
  monitor: "/images/supplier-monitor.webp" as string | null, // 1200 x 800, monitoring room
  dealer: "/images/supplier-dealer.webp" as string | null, // 1200 x 800, dealer meeting a client
  brand: "/images/supplier-brand.webp" as string | null, // 1200 x 800, branded product or shop
  hardware: "/images/supplier-hardware.webp" as string | null, // 1200 x 800, GPS trackers / installation
  software: "/images/supplier-software.webp" as string | null, // 1200 x 800, platform on laptop and phone
};

export const partnerModels = [
  {
    icon: "/icons/desktop-computer.svg",
    tint: "bg-sky-50 ring-sky-100",
    label: "Monitoring",
    id: "monitor-center",
    slot: "monitor" as const,
    alt: "Protrack monitoring center with live vehicle tracking screens",
    title: "Monitor center",
    body: "Run your own vehicle security and monitoring service. We supply the hardware and the software platform, backed by over 15 years of experience, so your center stays stable and secure.",
    tags: ["All-in-one platform", "15+ years experience", "24/7 stability"],
  },
  {
    icon: "/icons/handshake.svg",
    tint: "bg-amber-50 ring-amber-100",
    label: "Dealership",
    id: "dealers",
    slot: "dealer" as const,
    alt: "Protrack dealer meeting a customer to sell GPS trackers",
    title: "Dealer or reseller",
    body: "Sell Protrack GPS trackers in your area at factory prices. We own our hardware factory and software R&D team and release new products regularly, so you always have something new to offer.",
    tags: ["Factory direct", "New products", "R&D backed"],
  },
  {
    icon: "/icons/label.svg",
    tint: "bg-rose-50 ring-rose-100",
    label: "OEM / Brand",
    id: "brand-owners",
    slot: "brand" as const,
    alt: "GPS tracking products sold under a partner's own brand",
    title: "Brand owner",
    body: "Launch your own GPS tracking brand. Our platform supports white label and OEM in over 18 languages, so you can localise quickly and enter your target market with your own name.",
    tags: ["18+ languages", "White label", "Market ready"],
  },
];

export const oneStop = [
  {
    title: "Factory direct wholesale",
    body: "Better tracker choices at factory prices, with fast lead times.",
  },
  {
    title: "White label and OEM",
    body: "Your brand on the devices and the platform, in 18 languages.",
  },
  {
    title: "Roaming M2M SIM cards",
    body: "2G, 3G and 4G data SIMs that keep your communication costs low.",
  },
  {
    title: "Technical and after-sales team",
    body: "Skilled engineers for quick answers and fast issue resolution.",
  },
];

export const chat = [
  {
    from: "you",
    text: "Hi, I'm interested in starting my GPS business. Can you share information about your platform and products?",
  },
  {
    from: "us",
    text: "Hello! We offer GPS trackers, a GPS platform and multi-region roaming SIM cards, all customisable to your business needs.",
  },
  {
    from: "you",
    text: "Great! Can you send tracker samples and a test account for the platform?",
  },
  { from: "us", text: "Certainly. We will send the details shortly." },
];

export const vehicles = [
  { icon: "/icons/automobile.svg", label: "Car" },
  { icon: "/icons/motorcycle.svg", label: "Motorcycle" },
  { icon: "/icons/bus.svg", label: "School bus" },
  { icon: "/icons/taxi.svg", label: "Taxi" },
  { icon: "/icons/delivery-truck.svg", label: "Delivery van" },
  { icon: "/icons/articulated-lorry.svg", label: "Truck" },
  { icon: "/icons/fuel-pump.svg", label: "Fuel tanker" },
  { icon: "/icons/tractor.svg", label: "Machinery" },
  { icon: "/icons/bicycle.svg", label: "Bicycle" },
  { icon: "/icons/kick-scooter.svg", label: "Scooter" },
  { icon: "/icons/child.svg", label: "Children" },
  { icon: "/icons/dog-face.svg", label: "Pets" },
];

export const customTags = [
  "Business consulting",
  "Pre-installed GPS",
  "White label",
  "OEM / ODM",
];

export const hardwareUses = [
  "Car rental",
  "Fleet management",
  "Logistics",
  "Bus fleets",
];
export const softwareBrands = ["Coban", "Teltonika", "Concox", "Queclink"];

export const startSteps = [
  {
    icon: "/icons/speech-balloon.svg",
    tint: "bg-sky-50 ring-sky-100",
    title: "Talk to us",
    body: "Tell us about your market and the kind of GPS business you want to run.",
  },
  {
    icon: "/icons/package.svg",
    tint: "bg-amber-50 ring-amber-100",
    title: "Get samples and a test account",
    body: "Try our trackers and the platform with your own vehicles before you commit.",
  },
  {
    icon: "/icons/rocket.svg",
    tint: "bg-rose-50 ring-rose-100",
    title: "Launch your business",
    body: "Start selling with factory pricing, your own brand and our technical team behind you.",
  },
];

export type NavItem = {
  href?: string; // no href = coming soon
  external?: boolean;
  icon: string;
  title: string;
  sub: string;
};

/** Top bar menus, shown on every page. */
export const navMenus: { label: string; items: NavItem[] }[] = [
  {
    label: "Services",
    items: [
      {
        href: "/personal",
        icon: "/icons/automobile.svg",
        title: "Personal Tracking",
        sub: "Plans for your own vehicle",
      },
      {
        href: "/gps-supplier",
        icon: "/icons/briefcase.svg",
        title: "Business GPS Supply",
        sub: "For dealers, fleets and integrators",
      },
      {
        href: "/gps-supplier#custom-title",
        icon: "/icons/hammer-and-wrench.svg",
        title: "Custom Projects",
        sub: "Hardware and software for your needs",
      },
      {
        href: "/help",
        icon: "/icons/help-center-line.svg",
        title: "Help & Support",
        sub: "Get support and answers",
      },
    ],
  },
  {
    label: "Products",
    items: [
      {
        href: "/gps-trackers",
        icon: "/icons/gps-tracker-line.svg",
        title: "GPS Trackers",
        sub: "Hardware product line",
      },
      {
        href: "/gps-supplier#tracking-platform",
        icon: "/icons/tracking-platform-line.svg",
        title: "GPS Tracking Platform",
        sub: "Remote access and tracking",
      },
      {
        href: "/iot-sim-card",
        icon: "/icons/iot-sim-line.svg",
        title: "IoT SIM Card",
        sub: "Global roaming IoT solution",
      },
    ],
  },
  {
    label: "Solutions",
    items: [
      {
        href: "/gps-supplier#monitor-center",
        icon: "/icons/desktop-computer.svg",
        title: "Monitor Center",
        sub: "Run your own security service",
      },
      {
        href: "/gps-supplier#dealers",
        icon: "/icons/handshake.svg",
        title: "Dealers & Resellers",
        sub: "Sell trackers at factory prices",
      },
      {
        href: "/gps-supplier#brand-owners",
        icon: "/icons/label.svg",
        title: "Brand Owners",
        sub: "White label and OEM",
      },
    ],
  },
  {
    label: "Industries",
    items: [
      {
        href: "/gps-trackers#vehicle-tracking",
        icon: "/icons/delivery-truck.svg",
        title: "Vehicles & Fleets",
        sub: "Live location and engine cut-off",
      },
      {
        href: "/gps-trackers#cargo-tracking",
        icon: "/icons/package.svg",
        title: "Cargo & Logistics",
        sub: "Follow shipments to delivery",
      },
      {
        href: "/gps-trackers#school-bus-tracking",
        icon: "/icons/bus.svg",
        title: "School Buses",
        sub: "Student safety and route monitoring",
      },
      {
        href: "/gps-trackers#scooter-tracking",
        icon: "/icons/kick-scooter.svg",
        title: "E-scooters",
        sub: "Theft protection for rental fleets",
      },
    ],
  },
  {
    label: "About",
    items: [
      {
        href: "/#about",
        icon: "/icons/about-line.svg",
        title: "About Protrack",
        sub: "Who we are and what we do",
      },
      {
        href: "/iot-sim-card#coverage",
        icon: "/icons/sim-coverage-line.svg",
        title: "SIM Coverage Map",
        sub: "Global network availability",
      },
      {
        href: "https://www.protrack365.com/supportlist/devicelist.html",
        external: true,
        icon: "/icons/supported-devices-line.svg",
        title: "Supported Devices",
        sub: "Compatible hardware list",
      },
      {
        href: "https://www.protrack365.com/api.jsp",
        external: true,
        icon: "/icons/api-docs-line.svg",
        title: "API Documentation",
        sub: "Seamless system integration",
      },
      {
        icon: "/icons/news-line.svg",
        title: "News & Updates",
        sub: "Latest updates and insights",
      },
    ],
  },
];
