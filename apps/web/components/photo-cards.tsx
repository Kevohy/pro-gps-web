import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export type PhotoCard = {
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string;
  /** Which part of the photo stays in view, as an object-position class. */
  focus: string;
};

/* First card: beside the other two on desktop, on top of them on tablet. */
const tall = {
  card: "min-h-[400px] md:col-span-2 lg:col-span-1 lg:row-span-2 lg:min-h-[550px]",
  photo: "",
  shade:
    "bg-[linear-gradient(to_top,rgba(16,26,46,0.88),rgba(16,26,46,0.62)_50%,rgba(16,26,46,0.2)_85%)]",
  words: "max-w-md",
};

/* Other two. Phones and tablets: the photo fills the top and fades into navy
   under the words. Desktop: dark behind the words, clear over the photo. */
const short = {
  card: "min-h-[350px] lg:min-h-0",
  photo: "max-lg:h-[70%]!",
  shade:
    "bg-[linear-gradient(to_top,#101a2e_32%,rgba(16,26,46,0.78)_58%,rgba(16,26,46,0.1)_85%)] lg:bg-[linear-gradient(to_right,rgba(16,26,46,0.94),rgba(16,26,46,0.8)_55%,rgba(16,26,46,0.15))]",
  words: "lg:max-w-[17rem] xl:max-w-[20rem]",
};

/** Three photo cards, one tall and two short. Each whole card is one link. */
export function PhotoCards({ cards }: { cards: PhotoCard[] }) {
  return (
    <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:mt-6 lg:grid-rows-2 lg:gap-6">
      {cards.map((c, i) => {
        const look = i === 0 ? tall : short;
        const external = c.href.startsWith("http");
        return (
          <li
            key={c.title}
            data-dark
            className={`group relative isolate flex flex-col justify-end overflow-hidden rounded-2xl bg-navy p-5 text-white sm:p-7 ${look.card}`}
          >
            <Image
              src={c.image}
              alt=""
              fill
              sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
              className={`-z-20 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105 ${look.photo} ${c.focus}`}
            />
            {/* Darkens the photo behind the words */}
            <div
              aria-hidden
              className={`absolute inset-0 -z-10 ${look.shade}`}
            />

            <h3 className="text-xl font-semibold leading-snug sm:text-2xl">
              {c.title}
            </h3>
            <p
              className={`mt-2 text-base leading-relaxed text-white/85 ${look.words}`}
            >
              {c.text}
            </p>
            <Link
              href={c.href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              className="btn btn-primary mt-5 self-start after:absolute after:inset-0 group-hover:bg-white group-hover:text-navy"
            >
              {c.cta}
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
