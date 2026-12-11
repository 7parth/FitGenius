import { useEffect, useState } from "react";
type Point = [number, number];
function angle(a: Point, b: Point, c: Point) {
  const bearing = (p: Point) => Math.atan2(p[1] - b[1], p[0] - b[0]);
  return Math.round(
    (Math.acos(Math.cos(bearing(a) - bearing(c))) * 180) / Math.PI,
  );
}
export function Training() {
  const [movement, choose] = useState("Squat");
  const [depth, setDepth] = useState(60);
  const [playing, play] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const start = performance.now();
    function tick(now: number) {
      setDepth(Math.round(50 - 50 * Math.cos((now - start) / 650)));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const t = depth / 100;
  const hip: Point = [110 - 34 * t, 100 + 42 * t],
    knee: Point = [115 + 22 * t, 151 + 3 * t],
    ankle: Point = [110, 202];
  const shoulder: Point = [hip[0] + 20 * t, hip[1] - 54],
    elbow: Point = [shoulder[0] + 22, shoulder[1] + 16],
    hand: Point = [elbow[0] + 24, elbow[1] - 8];
  const points: Point[] =
    movement === "Squat"
      ? [ankle, knee, hip, shoulder, elbow, hand]
      : [
          [33, 175],
          [77, 145 + 16 * t],
          [111, 121 + 25 * t],
          [162, 96 + 36 * t],
          [178 + 18 * t, 140 + 8 * t],
          [158, 181],
        ];
  const joint = movement === "Squat" ? 1 : 4;
  return (
    <section id="movement">
      <div>
        <small>Movement analysis</small>
        <h2>Train with feedback you can actually see.</h2>
        <p>
          Follow the landmarks through a repetition and inspect the joint angle
          at each position.
        </p>
      </div>
      <div className="instrument">
        <small>Illustrative motion study</small>
        {["Squat", "Push-up"].map((name) => (
          <button
            key={name}
            aria-pressed={name === movement}
            onClick={() => choose(name)}
          >
            {name}
          </button>
        ))}
        <svg
          viewBox="0 0 240 220"
          className="pose"
          aria-label={movement + " joint diagram"}
          role="img"
        >
          <path d="M20 204H220" stroke="#C7C7C0" />
          <polyline
            points={points.join(" ")}
            fill="none"
            stroke="#1D3557"
            strokeWidth="5"
          />
          {points.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={i === joint ? 7 : 4}
              fill={i === joint ? "#D97757" : "#141413"}
            />
          ))}
          <circle
            cx={points[3][0] + 3}
            cy={points[3][1] - 17}
            r="12"
            fill="none"
            stroke="#5E5F5C"
            strokeWidth="2"
          />
        </svg>
        <strong>
          {movement === "Squat" ? "Knee" : "Elbow"} angle ·{" "}
          {angle(points[joint - 1], points[joint], points[joint + 1])}°
        </strong>
        <label>
          Rep position
          <input
            type="range"
            value={depth}
            onChange={(e) => {
              play(false);
              setDepth(+e.target.value);
            }}
          />
        </label>
        <button onClick={() => play(!playing)}>
          {playing ? "Pause" : "Play repetition"}
        </button>
      </div>
    </section>
  );
}
export function Nutrition() {
  const [target, setTarget] = useState(2000);
  const [protein, setProtein] = useState(110);
  const macros = [
    ["Protein", 70, 4, "#1D3557"],
    ["Carbs", 130, 4, "#D97757"],
    ["Fat", 40, 9, "#2D6A4F"],
  ] as const;
  const total = macros.reduce((sum, [, g, k]) => sum + g * k, 0);
  return (
    <section id="fuel">
      <div>
        <small>Nutrition intelligence</small>
        <h2>Fuel your body with precision.</h2>
        <p>Compare a sample day of meals with a daily energy target.</p>
      </div>
      <div className="instrument">
        <small>Illustrative meal journal</small>
        <svg
          viewBox="0 0 200 200"
          className="macro"
          role="img"
          aria-label={total + " calories consumed"}
        >
          {macros.map(([name, g, k, color], i) => (
            <g key={name} fill="none" strokeWidth="7">
              <circle cx="100" cy="100" r={85 - i * 12} stroke="#E8E6DC" />
              <circle
                cx="100"
                cy="100"
                r={85 - i * 12}
                pathLength="100"
                stroke={color}
                strokeDasharray={
                  Math.min(
                    100,
                    (100 * g) /
                      (name === "Protein"
                        ? protein
                        : (target * (name === "Carbs" ? 0.5 : 0.3)) / k),
                  ) + " 100"
                }
                transform="rotate(-90 100 100)"
              />
            </g>
          ))}
          <text x="100" y="104" textAnchor="middle" fill="#141413" fontSize="24" fontWeight="600">
            {total}
          </text>
          <text x="100" y="123" textAnchor="middle" fill="#5E5F5C">
            kcal
          </text>
        </svg>
        <div className="readings">
          {macros.map(([n, g, , c]) => (
            <span key={n} style={{ color: c }}>
              {n} {g} g
            </span>
          ))}
        </div>
        <label>
          Protein target · {protein} g
          <input
            type="range"
            min="70"
            max="180"
            value={protein}
            onChange={(e) => setProtein(+e.target.value)}
          />
        </label>
        <p>
          Breakfast · 430 kcal
          <br />
          Lunch · 730 kcal
        </p>
        <label>
          Daily energy target · {target} kcal
          <input
            type="range"
            min="1400"
            max="3000"
            step="50"
            value={target}
            onChange={(e) => setTarget(+e.target.value)}
          />
        </label>
      </div>
    </section>
  );
}
