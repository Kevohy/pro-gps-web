type Panel = {
  id: string;
  time: string;
  status: string;
  engine: string;
  device: string;
  distance: string;
  /** Spot in the photo (--x, --y as fractions of its size), the
   *  smallest left offset (--min) and visibility. */
  className: string;
  /** The same, for the smaller photo (see `compact`). */
  compactClassName: string;
};

// Sample readings, for decoration only. Positions match the vehicles in
// trackers-bg-v2.webp: update them if that photo changes.
const panels: Panel[] = [
  {
    // Truck
    id: "VT08F-40712",
    time: "2026-10-08",
    status: "Fast moving, 97kph",
    engine: "ON(3hr3min47s)",
    device: "Disarming, External Power ON",
    distance: "2449.7 km",
    className:
      "[--min:20px] sm:[--min:32px] [--x:0.085] [--y:0] xl:[--y:0.085]",
    compactClassName: "[--min:8px] [--x:0.085] [--y:0] after:left-[25%] max-[359px]:px-1.5",
  },
  {
    // Black car: stands on its roof, behind the slide text. Hidden on phones, where the trackers cover the car.
    id: "VT05R-70316",
    time: "2026-10-08",
    status: "Moving, 62kph",
    engine: "ON(1hr12min9s)",
    device: "Disarming, External Power ON",
    distance: "1286.4 km",
    className:
      "hidden md:block -translate-x-1/2 -translate-y-full [--min:0px] [--x:0.394] [--y:0.485]",
    compactClassName:
      "-translate-y-full [--min:0px] [--x:0.394] [--y:0.485] after:left-2 max-[359px]:translate-x-2 max-[359px]:px-1.5 max-[359px]:after:left-0",
  },
];

/** See-through tracking read-outs pinned to the vehicles in the slide photo.
 *  --w is the photo's drawn width (2:1, object-cover) and --p its horizontal
 *  object-position, so the panels follow the photo as it is cropped.
 *  `compact` is for a smaller photo with no dark layer or text over it,
 *  positioned at 22%: darker teal so it stays readable, and a line down to
 *  each vehicle. Phones get the short read-outs so both fit. */
export function TrackingPanels({ compact = false }: { compact?: boolean }) {
  const detail = compact ? "hidden sm:block" : "hidden xl:block";
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-5 [container-type:size]"
    >
      {panels.map((p) => (
        <div
          key={p.id}
          data-panel
          className={`absolute left-[max(var(--min),calc((100cqw-var(--w))*var(--p)+var(--w)*var(--x)))] top-[max(8px,calc(50cqh-var(--w)/4+var(--w)/2*var(--y)))] -skew-y-3 whitespace-nowrap rounded border px-2.5 py-1.5 [--p:0.22] [--w:max(100cqw,200cqh)] ${
            compact
              ? `border-teal-200/50 bg-[#124a61]/75 after:absolute after:top-full after:h-[calc(var(--w)*0.022)] after:w-0.5 after:bg-teal-200 text-[9px] leading-[12px] text-white/90 sm:text-[11px] sm:leading-[15px] ${p.compactClassName}`
              : `border-teal-200 bg-teal-600/60 text-[11px] leading-[15px] text-white opacity-30 md:[--p:0.5] ${p.className}`
          }`}
        >
          <p className="font-semibold">{p.id}</p>
          <p className={detail}>Time: {p.time}</p>
          <p>Status: {p.status}</p>
          <p className={detail}>Engine: {p.engine}</p>
          <p className={detail}>Device: {p.device}</p>
          <p>Distance: {p.distance}</p>
        </div>
      ))}
    </div>
  );
}
