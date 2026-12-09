export type FaqCategory = {
  id: CategoryId;
  name: string;
  blurb: string;
};

export type CategoryId = "general" | "software" | "hardware" | "billing" | "troubleshooting";

export type Faq = {
  id: string;
  category: CategoryId;
  question: string;
  /** Paragraphs. "protrack365.com" is turned into a link automatically. */
  answer: string[];
};

export const categories: FaqCategory[] = [
  { id: "general", name: "General", blurb: "GPS basics, coverage and vehicles" },
  { id: "software", name: "Software & App", blurb: "Accounts, login and the platform" },
  { id: "hardware", name: "Hardware & Device", blurb: "Trackers, installation and power" },
  { id: "billing", name: "Pricing & Renewal", blurb: "Subscriptions, airtime and payment" },
  { id: "troubleshooting", name: "Troubleshooting", blurb: "Offline devices and quick fixes" },
];

export const faqs: Faq[] = [
  // General
  {
    id: "who-is-my-supplier",
    category: "general",
    question: "Who is my supplier?",
    answer: [
      "Your supplier is the dealer or company that sold and installed your tracker. They created your account and handle renewals, offline devices, password resets and other support.",
      "If you are not sure who your supplier is, check your receipt or installation documents. If you bought directly from Protrack, contact us on WhatsApp or email.",
    ],
  },
  {
    id: "what-is-gps-tracking",
    category: "general",
    question: "What is GPS tracking?",
    answer: [
      "GPS tracking devices use the Global Positioning System to determine the exact location of a vehicle, person or asset. The position is recorded at regular intervals and sent over the mobile network to our tracking platform, where you can see it on a map in real time or review it for any period.",
      "For fleets, tracking also helps with scheduling maintenance, recording working hours and measuring distance travelled, so decisions are based on real data and drivers stay accountable.",
    ],
  },
  {
    id: "how-does-gps-tracking-work",
    category: "general",
    question: "How does GPS tracking work?",
    answer: [
      "The tracker sends its position at preset intervals, and our software turns those signals into the vehicle's location and route.",
      "The Protrack platform updates every ten seconds, giving you a continuous, real-time view of where your vehicle is and where it has been.",
    ],
  },
  {
    id: "track-from-outside-kenya",
    category: "general",
    question: "Can I track my vehicle from outside Kenya?",
    answer: [
      "Yes. As long as the tracker's SIM card has active airtime and the vehicle is in Kenya, you can follow it from anywhere in the world, whether you are in Dubai, the UK or the USA. Just open the Protrack app or visit protrack365.com.",
    ],
  },
  {
    id: "works-outside-nairobi",
    category: "general",
    question: "Does GPS tracking work outside Nairobi, in Mombasa, Kisumu or Eldoret?",
    answer: [
      "Yes. It works anywhere in Kenya with Safaricom coverage, including Nairobi, Mombasa, Kisumu, Nakuru, Eldoret, Garissa, Malindi, Thika and all major towns. If Safaricom has signal, your tracker works.",
    ],
  },
  {
    id: "which-vehicles",
    category: "general",
    question: "What vehicles can use a GPS tracker?",
    answer: [
      "Almost any vehicle or asset: private cars, motorcycles and boda bodas, trucks, buses, matatus, vans and construction machinery. Portable trackers can also be used for containers, generators and other valuable equipment.",
    ],
  },
  {
    id: "data-storage",
    category: "general",
    question: "Where is the data stored and for how long?",
    answer: [
      "Protrack uses well-known cloud servers to store customer data securely. GPS data for each device is kept for 3 months by default. Account data is stored for as long as your account exists.",
      "To extend history storage to 1 or 2 years, contact your supplier.",
    ],
  },
  {
    id: "insurance-discount",
    category: "general",
    question: "Will my insurance company lower my premium if I have a GPS tracker?",
    answer: [
      "Some insurers in Kenya offer better terms for vehicles fitted with a tracker, and some require one for certain vehicles. Policies differ, so ask your insurer directly. If they need proof of installation, your supplier can provide it.",
    ],
  },

  // Software & App
  {
    id: "get-account",
    category: "software",
    question: "How do I get a Protrack account?",
    answer: [
      "Accounts are created by your supplier, the dealer or company that sold and installed your tracker, when your device is set up. They give you your account name and password.",
      "Your supplier manages your account from then on, so contact them for any changes or support.",
    ],
  },
  {
    id: "how-to-login",
    category: "software",
    question: "How do I log in to the Protrack app?",
    answer: [
      "Download the Protrack app from the App Store or Google Play, then sign in with the account name and password your supplier gave you. You can also log in on a computer at protrack365.com.",
      "If you don't have your login details, contact your supplier.",
    ],
  },
  {
    id: "forgot-password",
    category: "software",
    question: "What can I do if I forgot my account password?",
    answer: [
      "If you added a recovery email to your account, you can reset your password on the web login page using that email and your account name.",
      "If you did not add a recovery email, contact your supplier and they will reset it for you.",
    ],
  },
  {
    id: "forgot-account-new-phone",
    category: "software",
    question: "I changed my phone and forgot my account and password. What should I do?",
    answer: [
      "Contact your supplier to recover your account. To confirm it is yours, have details ready such as the device IMEI, number plate, device name, registered email or the tracker's SIM card number.",
    ],
  },
  {
    id: "api-denied",
    category: "software",
    question: "Why does the system reply \"Denied\" when I try to access the platform API?",
    answer: [
      "API access has to be authorised first. Contact your supplier to apply for access before using it.",
    ],
  },
  {
    id: "custom-api",
    category: "software",
    question: "Can I get a customised API for my project?",
    answer: [
      "Yes. Send the details of the API format you need to your supplier and they will review it with you.",
    ],
  },

  // Hardware & Device
  {
    id: "where-installed",
    category: "hardware",
    question: "Where is a GPS tracker installed on a car?",
    answer: [
      "Your supplier's technician hides the tracker in a discreet place, usually behind the dashboard, and connects it to the vehicle's power. The exact spot depends on the vehicle model and is chosen so it is hard to find and remove.",
    ],
  },
  {
    id: "battery-drain",
    category: "hardware",
    question: "Will the tracker drain my car battery?",
    answer: [
      "No. Trackers draw very little power and are designed to run from the vehicle's battery without affecting normal use. If your vehicle will be parked for a long period, ask your supplier about the best settings.",
    ],
  },
  {
    id: "engine-cutoff",
    category: "hardware",
    question: "Can I stop my vehicle's engine remotely?",
    answer: [
      "Selected tracker models support remote engine cut-off through a relay fitted during installation. Ask your supplier whether your tracker supports it or which model suits your vehicle.",
    ],
  },

  // Pricing & Renewal
  {
    id: "renew-subscription",
    category: "billing",
    question: "How do I renew my subscription?",
    answer: [
      "Renewals are handled by your supplier, the dealer or company that sold and installed your tracker. Contact them before your subscription ends to renew and pay.",
      "Have your device IMEI or number plate ready so they can find your account quickly.",
    ],
  },
  {
    id: "sim-airtime",
    category: "billing",
    question: "Does the tracker's SIM card need airtime?",
    answer: [
      "Yes. The SIM card inside the tracker needs active airtime or data to send its location. If it runs out, the tracker goes offline until it is topped up.",
      "If you are not sure how to top up the tracker's SIM, contact your supplier.",
    ],
  },

  // Troubleshooting
  {
    id: "tracker-offline",
    category: "troubleshooting",
    question: "Why is my tracker showing offline?",
    answer: [
      "The most common causes are: the tracker's SIM card has run out of airtime or data, the subscription has expired, the vehicle is in an area with no network coverage, or the tracker has lost power.",
      "Move the vehicle to an area with signal and check that the battery is connected. If it is still offline, contact your supplier with your device IMEI or number plate.",
    ],
  },
  {
    id: "location-not-updating",
    category: "troubleshooting",
    question: "Why is my vehicle's location not updating or wrong?",
    answer: [
      "GPS needs a clear view of the sky. Inside basements, tunnels or covered parking the tracker may show its last known position. Once the vehicle is back in the open, the location updates automatically.",
      "If the location still does not update, contact your supplier.",
    ],
  },
  {
    id: "cannot-login",
    category: "troubleshooting",
    question: "I can't log in to the app. What should I check?",
    answer: [
      "Make sure your phone has internet access and the app is up to date, then check your account name and password carefully.",
      "If you still can't log in, contact your supplier to reset your password or check your account.",
    ],
  },
];
