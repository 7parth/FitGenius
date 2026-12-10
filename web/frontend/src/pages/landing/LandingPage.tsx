import { Connected } from "./Connected";
import { Training, Nutrition } from "./Signals";
import { Body, Anatomy } from "./Body";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import "./landing.css";
export default function LandingPage() {
  const signedIn = useAuthStore((state) => state.isAuthenticated);
  return (
    <div className="bio">
      <a className="skip" href="#story">
        Skip to main content
      </a>
      <header>
        <b>ϟ FitGenius</b>
        <nav>
          <a href="#movement">Movement</a>
          <a href="#fuel">Nutrition</a>
          <Link to={signedIn ? "/dashboard" : "/login"}>
            {signedIn ? "Open dashboard" : "Sign in"} →
          </Link>
        </nav>
      </header>
      <main id="story">
        <section className="awakening">
          <div>
            <small>FitGenius / Body intelligence</small>
            <h1>
              Your body has a story.
              <br />
              <em>Let's understand it.</em>
            </h1>
            <p>
              Your training, nutrition, movement, and recovery are connected.
              FitGenius brings them together to help you understand your body
              and make better decisions.
            </p>
            <a className="cta" href="#atlas">
              Discover FitGenius ↓
            </a>
          </div>
          <div className="scanner">
            <Body />
            <span>Anterior view</span>
          </div>
        </section>
        <Anatomy />
        <Training />
        <Nutrition />
        <Connected />
      </main>
      <footer>
        <b>FitGenius</b>
        <a href="#story">Back to top ↑</a>
      </footer>
    </div>
  );
}
