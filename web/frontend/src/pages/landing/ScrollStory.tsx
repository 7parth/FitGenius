import { useEffect, useRef, useState } from "react";
import { Body } from "./Body";

const captions = [
  "Surface scan",
  "Muscle atlas",
  "Movement study",
  "Energy distribution",
  "Coach signals",
  "Connected systems",
  "Whole body",
];
export function ScrollStory() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [chapter, setChapter] = useState(0);
  useEffect(() => {
    const surface = canvas.current!,
      host = stage.current!;
    const sections = Array.from(
      host.parentElement!.querySelectorAll("section"),
    );
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let controller: AbortController,
      frame = 0;
    let engine:
      | Awaited<ReturnType<typeof import("./storyRenderer").createStory>>
      | undefined;
    let stops: number[] = [];
    function measure() {
      stops = sections.map(
        (section) => section.getBoundingClientRect().top + scrollY,
      );
      schedule();
    }
    function paint() {
      frame = 0;
      const anchor = scrollY + innerHeight * 0.25;
      let index = 0;
      while (index < 6 && anchor >= stops[index + 1]) index++;
      const t =
        index === 6
          ? 0
          : Math.max(
              0,
              (anchor - stops[index]) /
                Math.max(1, stops[index + 1] - stops[index]),
            );
      const progress = Math.min(6, index + t);
      setChapter(Math.round(progress));
      engine?.draw(progress);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function stop() {
      controller?.abort();
      engine?.dispose();
      engine = undefined;
      setReady(false);
    }
    async function start() {
      stop();
      if (preference.matches) return;
      controller = new AbortController();
      const { signal } = controller;
      try {
        const { createStory } = await import("./storyRenderer");
        if (signal.aborted) return;
        const next = await createStory(surface, signal);
        if (signal.aborted) {
          next.dispose();
          return;
        }
        engine = next;
        setReady(true);
        schedule();
      } catch {
        if (!signal.aborted) setReady(false);
      }
    }
    const resize = new ResizeObserver(measure);
    sections.forEach((section) => resize.observe(section));
    resize.observe(host);
    addEventListener("scroll", schedule, { passive: true });
    preference.addEventListener("change", start);
    surface.addEventListener("webglcontextlost", stop);
    measure();
    void start();
    return () => {
      surface.removeEventListener("webglcontextlost", stop);
      stop();
      resize.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      preference.removeEventListener("change", start);
    };
  }, []);
  return (
    <div ref={stage} className="story-stage" aria-hidden="true">
      <div className="story-field">
        {!ready && <Body />}
        <canvas ref={canvas} style={{ opacity: ready ? 1 : 0 }} />
        <span>{captions[chapter]}</span>
      </div>
    </div>
  );
}
