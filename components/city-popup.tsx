"use client";

import * as React from "react";
import Image from "next/image";
import { Snowflake, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { City } from "@/lib/cities";
import { cityImage, cityImageSrc } from "@/lib/city-images";
import { cn } from "@/lib/utils";

/** Screen point the popup grows out of and shrinks back into: the city on the globe. */
export type PopupOrigin = { x: number; y: number };

type CityPopupProps = {
  city: City;
  origin: PopupOrigin | null;
  reduceMotion: boolean;
  /** Called after the closing animation finishes. */
  onClosed: () => void;
};

const OPEN_MS = 650;
const CLOSE_MS = 300;

export function CityPopup({ city, origin, reduceMotion, onClosed }: CityPopupProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const backdropRef = React.useRef<HTMLDivElement>(null);
  const closing = React.useRef(false);
  const [loaded, setLoaded] = React.useState(false);
  const image = cityImage(city.rank);

  /** Distance from the card's center to the city on the globe. */
  const offsetToOrigin = React.useCallback(() => {
    const card = cardRef.current;
    if (!card || !origin) return null;
    const rect = card.getBoundingClientRect();
    return {
      dx: origin.x - (rect.left + rect.width / 2),
      dy: origin.y - (rect.top + rect.height / 2),
    };
  }, [origin]);

  React.useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    card.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    backdropRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: reduceMotion ? 120 : 380,
      easing: "ease-out",
    });

    const offset = reduceMotion ? null : offsetToOrigin();
    if (!offset) {
      card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
      return;
    }
    card.animate(
      [
        {
          transform: `translate(${offset.dx}px, ${offset.dy}px) scale(0.04)`,
          opacity: 0,
          filter: "blur(12px)",
        },
        { opacity: 1, offset: 0.3 },
        { transform: "translate(0, 0) scale(1)", opacity: 1, filter: "blur(0px)" },
      ],
      { duration: OPEN_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, [offsetToOrigin, reduceMotion]);

  const close = React.useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const card = cardRef.current;
    const offset = reduceMotion ? null : offsetToOrigin();
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reduceMotion ? 100 : CLOSE_MS,
      fill: "forwards",
    });
    if (!card || !offset) {
      onClosed();
      return;
    }
    const animation = card.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: `translate(${offset.dx}px, ${offset.dy}px) scale(0.04)`, opacity: 0 },
      ],
      { duration: CLOSE_MS, easing: "cubic-bezier(0.7, 0, 0.84, 0)", fill: "forwards" },
    );
    // On a slow device the animation can report "finished" late; don't let
    // closing wait on it.
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onClosed();
    };
    animation.onfinish = finish;
    window.setTimeout(finish, CLOSE_MS + 150);
  }, [offsetToOrigin, onClosed, reduceMotion]);

  // Escape closes; Tab stays inside the popup while it's open.
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab" || !cardRef.current) return;
      const focusable = [
        ...cardRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
      ];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={backdropRef}
        aria-hidden
        onClick={close}
        className="absolute inset-0 bg-[#030810]/70 backdrop-blur-[3px]"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="city-popup-title"
        className="relative flex max-h-[calc(100svh-1.5rem)] w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-amber-100/20 bg-[#0c1a2a] text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,0.85)]"
      >
        <div className="relative aspect-[16/10] shrink-0 overflow-hidden bg-[#13263a]">
          {!loaded && (
            <div
              aria-hidden
              className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/5 via-white/10 to-white/5"
            />
          )}
          {image && (
            <Image
              src={cityImageSrc(image)}
              alt={`${city.name}, ${city.country}`}
              width={image.width}
              height={image.height}
              unoptimized
              priority
              onLoad={() => setLoaded(true)}
              className={cn(
                "h-full w-full object-cover transition-opacity duration-500",
                loaded ? "opacity-100" : "opacity-0",
                !reduceMotion && "city-popup-photo",
              )}
            />
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-[#0c1a2a] via-[#0c1a2a]/25 to-transparent"
          />
          <Button
            data-autofocus
            variant="ghost"
            size="icon"
            aria-label={`Close ${city.name}`}
            onClick={close}
            className="absolute top-3 right-3 rounded-full bg-black/35 text-white backdrop-blur-sm hover:bg-black/55 hover:text-white"
          >
            <X aria-hidden />
          </Button>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-red-500/90 px-2.5 py-0.5 font-semibold tabular-nums text-white">
                #{city.rank}
              </span>
              <span className="text-white/75">{city.region}</span>
            </div>
            <h2
              id="city-popup-title"
              className="mt-2 font-heading text-4xl leading-none text-amber-50 sm:text-5xl"
            >
              {city.name}
            </h2>
            <p className="mt-1.5 text-sm text-white/75">{city.country}</p>
          </div>
        </div>

        <div className="overflow-y-auto px-5 pt-3 pb-5">
          <p className="text-[15px] leading-relaxed text-white/85">{city.blurb}</p>

          <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-200 uppercase">
              <Snowflake aria-hidden className="size-3.5" />
              In December
            </p>
            <p className="mt-1 text-sm leading-relaxed text-white/80">{city.december}</p>
          </div>

          {city.advisory && (
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-amber-100/85">
              <TriangleAlert aria-hidden className="mt-px size-4 shrink-0 text-amber-300" />
              Check current government travel advisories before planning a trip.
            </p>
          )}

          {image && (
            <p className="mt-4 text-[11px] leading-snug text-white/40">
              Photo:{" "}
              <a
                href={image.source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/20 underline-offset-2 hover:text-white/70"
              >
                {image.artist}
              </a>
              ,{" "}
              {image.licenseUrl ? (
                <a
                  href={image.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-white/20 underline-offset-2 hover:text-white/70"
                >
                  {image.license}
                </a>
              ) : (
                image.license
              )}
              , via Wikimedia Commons
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
