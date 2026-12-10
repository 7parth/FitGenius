import { TerrainBackdrop } from "./TerrainBackdrop";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Body } from "./Body";
const signals = [
  [
    "Training",
    "How can I review my last set?",
    "Open the pose summary and compare the joint angles across repetitions.",
    "Squat · 3 sets",
  ],
  [
    "Nutrition",
    "What did I log today?",
    "Your sample journal contains breakfast and lunch. Open either meal to review its ingredients.",
    "2 meals · 1,160 kcal",
  ],
  [
    "Recovery",
    "How can I track my recovery?",
    "Record sleep and how you feel before training. Review these entries alongside your workout history.",
    "Sleep entry · 7 h",
  ],
  [
    "AI Coach",
    "Where should I start?",
    "Choose a training goal, set your available time and review the first session in your planner.",
    "Session plan · 30 min",
  ],
] as const;
export function Connected() {
  const [topic, setTopic] = useState(0);
  const [signal, setSignal] = useState(0);
  return (
    <>
      <section id="coach">
        <div>
          <small>AI Coach</small>
          <h2>Intelligence that adapts to you.</h2>
          <p>
            Explore a sample conversation about training, nutrition and
            recovery.
          </p>
        </div>
        <div className="instrument">
          <small>Scripted coach preview</small>
          {signals.slice(0, 3).map(([label], i) => (
            <button
              key={label}
              aria-pressed={i === topic}
              onClick={() => setTopic(i)}
            >
              {label}
            </button>
          ))}
          <div key={topic} aria-live="polite" className="conversation">
            <p>{signals[topic][1]}</p>
            <b>FitGenius Coach</b>
            <p>{signals[topic][2]}</p>
          </div>
        </div>
      </section>
      <section id="systems">
        <div>
          <small>Connected ecosystem</small>
          <h2>One body. Multiple signals. One intelligent system.</h2>
          <p>
            Your training, nutrition, recovery and coaching come together in
            your dashboard.
          </p>
          <a className="cta" href="#join">
            Start Your Journey ↓
          </a>
        </div>
        <div className="instrument">
          <small>Sample dashboard</small>
          <div className="network">
            <Body />
            {signals.map(([label], i) => (
              <button
                key={label}
                aria-pressed={i === signal}
                onClick={() => setSignal(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <output>{signals[signal][3]}</output>
        </div>
      </section>
      <section id="join">
        <TerrainBackdrop />
        <div>
          <small>FitGenius</small>
          <h2>Your next chapter starts here.</h2>
          <p>
            Build a clearer understanding of your body. Make every training
            session count.
          </p>
        </div>
        <div>
          <Link className="cta" to="/register">
            Create Your FitGenius Account
          </Link>
          <p>
            <Link to="/dashboard">Explore Dashboard →</Link>
          </p>
        </div>
      </section>
    </>
  );
}
