import { Snowfall } from "@/components/snowfall";
import { InteractiveGlobeExplorer } from "@/components/ui/interactive-globe-explorer";
import { CITIES } from "@/lib/cities";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-x-hidden bg-[radial-gradient(ellipse_at_top,#173a52_0%,#0a1726_45%,#050a12_100%)] text-white md:h-dvh md:min-h-[600px] md:overflow-hidden">
      <Snowfall className="absolute inset-0 -z-10 h-full w-full" />

      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2 px-5 pt-5 pb-4 sm:px-8 md:px-12">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1 text-xs font-medium text-red-100">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-400" />
            Holiday edition
          </p>
          <h1 className="font-heading text-3xl leading-tight text-amber-50 md:text-5xl">
            Around the World in 200 Cities
          </h1>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-white/65">
          The ranked list from Lonely Planet’s <cite>The Cities Book</cite>, lit up on a
          nighttime globe. Pick a city from the list or the globe, then zoom in to see more
          names.
        </p>
      </header>

      <InteractiveGlobeExplorer
        cities={CITIES}
        className="mx-3 mb-2 h-[85svh] min-h-[520px] w-auto md:mx-6 md:h-auto md:min-h-0 md:flex-1"
      />

      <footer className="px-5 pb-3 text-[11px] leading-snug text-white/40 sm:px-8 md:px-12">
        Ranks follow a fan transcription of Lonely Planet’s <cite>The Cities Book</cite>. The
        transcription doesn’t say which edition it comes from. City notes are written for this
        page. Not affiliated with Lonely Planet.
      </footer>
    </main>
  );
}
