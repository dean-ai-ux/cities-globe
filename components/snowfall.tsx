"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type Flake = { x: number; y: number; r: number; vy: number; phase: number; alpha: number };

/**
 * Gentle canvas snowfall. Flakes per square pixel is `density`.
 * With reduced motion on, it draws one still frame instead of animating.
 */
export function Snowfall({ className, density = 0.00012 }: { className?: string; density?: number }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flakes: Flake[] = [];
    let frame = 0;
    let width = 0;
    let height = 0;

    const makeFlake = (anywhere: boolean): Flake => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : -6,
      r: 0.6 + Math.random() * 2.1,
      vy: 0.25 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.3 + Math.random() * 0.5,
    });

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#ffffff";
      for (const f of flakes) {
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const step = () => {
      for (const f of flakes) {
        f.y += f.vy * (0.6 + f.r * 0.3);
        f.phase += 0.012;
        f.x += Math.sin(f.phase) * 0.3;
        if (f.y > height + 6) Object.assign(f, makeFlake(false));
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;
      }
      draw();
      frame = window.requestAnimationFrame(step);
    };

    const start = () => {
      window.cancelAnimationFrame(frame);
      if (motion.matches) draw();
      else frame = window.requestAnimationFrame(step);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.round(width * height * density) }, () => makeFlake(true));
      start();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    motion.addEventListener("change", start);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", start);
    };
  }, [density]);

  return <canvas ref={canvasRef} aria-hidden className={cn("pointer-events-none", className)} />;
}
