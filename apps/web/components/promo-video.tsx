"use client";

import { useEffect, useRef } from "react";

/**
 * Plays silently while it is on screen and pauses when scrolled away.
 * Nothing is downloaded until it comes into view. Visitors who ask for
 * reduced motion or data saving get the cover image and press play.
 */
export function PromoVideo({
  src,
  poster,
  label,
}: {
  src: string;
  poster: string;
  label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !("IntersectionObserver" in window)) return;

    const { connection } = navigator as Navigator & {
      connection?: { saveData?: boolean };
    };
    // Cleared once the visitor pauses, so we never restart against their wish.
    let autoPlay =
      !connection?.saveData &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = false;

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          if (!video.paused) {
            autoPlay = true;
            video.pause();
          }
        } else if (autoPlay) {
          video.play().catch(() => {});
        }
      },
      { threshold: 0.4 },
    );
    // "pause" fires late, so a pause seen while on screen came from the visitor.
    const onPause = () => {
      if (visible && !document.hidden) autoPlay = false;
    };
    video.addEventListener("pause", onPause);
    io.observe(video);
    return () => {
      io.disconnect();
      video.removeEventListener("pause", onPause);
    };
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      aria-label={label}
      width={1920}
      height={1080}
      preload="none"
      muted
      loop
      playsInline
      controls
      className="aspect-video h-auto w-full rounded-2xl bg-surface ring-1 ring-line"
    />
  );
}
