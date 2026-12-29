import { PhotoCards, type PhotoCard } from "@/components/photo-cards";

const cards: PhotoCard[] = [
  {
    title: "Vehicle Tracking",
    text: "See where your car, motorbike or truck is at any time, and replay past trips on your phone.",
    cta: "Choose Your Package",
    href: "/personal",
    image: "/deliver/owner-tracking-v2.webp",
    focus: "object-[54%_30%]",
  },
  {
    title: "Vehicle Alarm System",
    text: "Get phone alerts when the engine starts or the car leaves your safe area, and stop it remotely.",
    cta: "See Plans",
    href: "/personal#plans",
    image: "/deliver/owner-alarm-v2.webp",
    focus: "object-[100%_50%]",
  },
  {
    title: "Fleet Management",
    text: "Run more than one vehicle? See them all on one map, with trip and mileage reports.",
    cta: "Manage My Fleet",
    href: "/gps-trackers#vehicle-tracking",
    image: "/deliver/owner-fleet.webp",
    focus: "object-[100%_50%]",
  },
];

/** What Protrack offers people with their own vehicle. */
export function ForVehicleOwners() {
  return (
    <section
      id="vehicle-owners"
      aria-labelledby="owners-title"
      className="bg-surface py-6 sm:py-7 lg:py-9"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <p className="font-semibold text-brand-dark">For Vehicle Owners</p>
        <h2
          id="owners-title"
          className="mt-1 text-balance text-[1.7rem] font-semibold leading-tight text-ink sm:text-4xl xl:text-[2.6rem]"
        >
          Vehicle Tracking, Alarm & Fleet Management
        </h2>
        <PhotoCards cards={cards} />
      </div>
    </section>
  );
}
