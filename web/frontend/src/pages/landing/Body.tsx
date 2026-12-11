import { lazy, Suspense, useId, useState } from "react";
const Atlas = lazy(() => import("@/components/anatomy/AnatomyViewer"));
const outline =
  "M100 10 C82 10 80 28 86 44 L88 54 Q82 60 65 63 Q48 65 45 87 L39 122 24 166 Q21 180 28 179 L48 143 59 113 65 98 Q72 120 65 143 Q60 160 66 190 L74 224 72 246 81 281 76 296 90 296 94 280 93 247 100 201 107 247 106 280 110 296 124 296 119 281 128 246 126 224 134 190 Q140 160 135 143 Q128 120 135 98 L141 113 152 143 172 179 Q179 180 176 166 L161 122 155 87 Q152 65 135 63 Q118 60 112 54 L114 44 C120 28 118 10 100 10Z";
export function Body() {
  const id = useId();
  return (
    <svg viewBox="0 0 200 310" aria-hidden="true" className="scan-body">
      <defs>
        <clipPath id={id}>
          <path d={outline} />
        </clipPath>
      </defs>
      <path d={outline} fill="#F8F6F0" stroke="#171717" strokeWidth="1.2" />
      <g
        clipPath={"url(#" + id + ")"}
        fill="none"
        stroke="#68645F"
        strokeWidth=".7"
      >
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={
              "M15 " +
              i * 5 +
              " Q70 " +
              (i * 5 - 15) +
              " 100 " +
              (i * 5 + 1) +
              " T185 " +
              i * 5
            }
          />
        ))}
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d={"M" + i * 12 + " 0 Q100 158 " + i * 12 + " 310"}
            opacity=".5"
          />
        ))}
      </g>
    </svg>
  );
}
export function Anatomy() {
  const [open, setOpen] = useState(false);
  const [exercise, setExercise] = useState("Squat");
  return (
    <section id="atlas">
      <div>
        <small>Anatomy atlas</small>
        <h2>Understand what makes you move.</h2>
        <p>
          Explore muscle groups from every angle. Select a muscle to see its
          name and role.
        </p>
        <a href="/anatomy/ATTRIBUTION.txt">Atlas credits</a>
      </div>
      <div className="instrument">
        {open ? (
          <>
          <button onClick={() => setOpen(false)}>Show static view</button>
          <Suspense fallback={<p>Loading muscle atlas…</p>}>
            <Atlas
              view="front"
              revision={0}
              exercise={exercise}
              choices={["Squat", "Push-up", "Dumbbell Bicep Curl"]}
              onExercise={setExercise}
            />
          </Suspense>
          </>
        ) : (
          <>
            <Body />
            <button onClick={() => setOpen(true)}>Explore 3D anatomy ↗</button>
          </>
        )}
      </div>
    </section>
  );
}
