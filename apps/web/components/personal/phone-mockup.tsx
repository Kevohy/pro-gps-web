import Image from "next/image";

/** Real screenshot of the Protrack GPS app (phone frame included in the image). */
export function PhoneMockup({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <div className={`relative mx-auto w-full max-w-[300px] ${className}`}>
      <Image
        src="/images/protrack-app-tracking-v2.webp"
        alt="Protrack GPS tracking app showing a parked vehicle on the map with engine status, battery and mileage"
        width={736}
        height={1489}
        priority={priority}
        sizes="(max-width: 640px) 220px, 260px"
        className="h-auto w-full"
      />
    </div>
  );
}
