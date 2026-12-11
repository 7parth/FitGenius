import { ScrollStory } from "./ScrollStory";
import { TerrainBackdrop } from "./TerrainBackdrop";
import { useEffect } from "react";
import { Connected } from "./Connected";
import { Training, Nutrition } from "./Signals";
import { Body, Anatomy } from "./Body";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { BrandLogo } from "@/components/brand/BrandLogo";
import "./landing.css";
export default function LandingPage() {
  const signedIn = useAuthStore((state) => state.isAuthenticated);
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <div className="bio">
      <TerrainBackdrop />
      <header>
        <Link to="/" aria-label="FitGenius home">
          <BrandLogo theme="light" size="sm" />
        </Link>
        <nav>
          <a className="editorial-underline-link" href="#movement">Movement</a>
          <a className="editorial-underline-link" href="#fuel">Nutrition</a>
          <Link to={signedIn ? "/dashboard" : "/login"}>
            {signedIn ? "Open dashboard" : "Sign in"} →
          </Link>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        <ScrollStory />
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
        <BrandLogo theme="light" size="sm" showTagline />
        <a className="editorial-underline-link" href="#main-content">Back to top ↑</a>
      </footer>
    </div>
  );
}
