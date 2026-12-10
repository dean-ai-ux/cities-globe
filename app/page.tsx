import { Snowfall } from "@/components/snowfall";
import { InteractiveGlobeExplorer } from "@/components/ui/interactive-globe-explorer";
import { CITIES } from "@/lib/cities";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-x-hidden bg-[radial-gradient(ellipse_at_top,#173a52_0%,#0a1726_45%,#050a12_100%)] text-white md:h-dvh md:min-h-[600px] md:overflow-hidden">
      <Snowfall className="absolute inset-0 -z-10 h-full w-full" />

      <header className="px-5 pt-5 pb-4 sm:px-8 md:px-12">
        <h1 className="font-heading leading-tight text-amber-50">
          <span className="block text-3xl md:text-5xl">Merry Christmas Mom!</span>{" "}
          <span className="mt-1 block text-lg text-amber-50/75 md:text-2xl">
            Here are some cities to consider living in.
          </span>
        </h1>
      </header>

      <InteractiveGlobeExplorer
        cities={CITIES}
        className="mx-3 mb-2 h-[85svh] min-h-[520px] w-auto md:mx-6 md:h-auto md:min-h-0 md:flex-1"
      />

      <footer className="px-5 pb-3 text-[11px] leading-snug text-white/40 sm:px-8 md:px-12">
        Ranks follow a fan transcription of Lonely Planet’s <cite>The Cities Book</cite>. The
        transcription doesn’t say which edition it comes from. City notes are written for this
        page. Photos come from Wikimedia Commons, credited in each city’s card. Not affiliated
        with Lonely Planet.
      </footer>
    </main>
  );
}
