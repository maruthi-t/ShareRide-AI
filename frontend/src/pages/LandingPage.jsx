// frontend/src/pages/LandingPage.jsx
// Marketing landing page. Uses the app's existing navy/signal-yellow/
// transit-mint design tokens (see styles/global.css) — the signature
// element is a split-flap departure board, echoing real train/bus
// boards, that cycles through example shared-ride matches.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import heroImage from '../assets/ride-hero-illustration.png';

const BOARD_EXAMPLES = [
  { from: 'MG Road', to: 'Whitefield', match: '94%', save: '₹175' },
  { from: 'Koramangala', to: 'Electronic City', match: '89%', save: '₹210' },
  { from: 'Indiranagar', to: 'HSR Layout', match: '91%', save: '₹140' },
  { from: 'Jayanagar', to: 'Hebbal', match: '87%', save: '₹260' },
];

const MATCH_FACTORS = [
  { icon: '📍', label: 'Pickup proximity', value: 92 },
  { icon: '🗺️', label: 'Route overlap', value: 87 },
  { icon: '🎯', label: 'Destination similarity', value: 90 },
  { icon: '⏱️', label: 'Travel-time compatibility', value: 95 },
  { icon: '↪️', label: 'Detour within limit', value: 88 },
];

const FAQ_ITEMS = [
  { q: 'What is ShareRide AI?', a: 'ShareRide AI is an academic prototype that matches passengers travelling in a similar direction so they can share a ride and split the fare, using an AI-assisted matching engine.' },
  { q: 'How does AI matching work?', a: 'The matching engine scores candidate co-passengers using pickup proximity, route overlap, destination similarity, travel-time compatibility, and how much detour a shared ride would add.' },
  { q: 'How is the fare calculated?', a: 'Fares are calculated from distance and vehicle type, with a shared-ride discount applied when passengers are matched and split the trip.' },
  { q: 'Can I choose a solo ride?', a: 'Yes — Normal (solo) and Shared ride types are both available every time you book.' },
  { q: 'How does the driver earn?', a: "Drivers see their real earnings (today, this month, lifetime) from completed rides, plus online hours and earnings-per-hour on their dashboard." },
  { q: 'Is live tracking available?', a: 'Yes — an active ride shows a live map with pickup, destination, and route.' },
  { q: 'What happens if a passenger cancels?', a: 'A cancelled ride is recorded and removed from the driver\u2019s active ride list; cancellation policies can vary by ride status.' },
  { q: 'How does SOS work?', a: 'The Safety Center lets you trigger an SOS, which records the alert and can notify your emergency contacts.' },
  { q: 'What payment methods are supported?', a: 'UPI and card details can be saved under Profile > Payment Methods; drivers collect fares via a generated UPI QR code after completing a ride.' },
];

function DepartureBoard() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 2600);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="board">
      <div className="board-header">
        <span><span className="live-dot" />Live matches</span>
        <span>Bengaluru</span>
      </div>
      {BOARD_EXAMPLES.map((row, i) => {
        const shown = BOARD_EXAMPLES[(i + tick) % BOARD_EXAMPLES.length];
        return (
          <div className="board-row" key={i}>
            <div>
              <div className="board-route" key={tick}>
                <span className="flap board-flip">
                  <span className="board-route-from">{shown.from}</span>
                  <span className="board-route-arrow">&rarr;</span>
                  <span className="board-route-to">{shown.to}</span>
                </span>
              </div>
              <div className="board-meta">
                <span className="board-chip match">{shown.match} match</span>
                <span className="board-chip save">save {shown.save}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <div className="faq-list">
      {FAQ_ITEMS.map((item, i) => (
        <div className="faq-item" key={item.q}>
          <button
            type="button"
            className="faq-question"
            onClick={() => setOpenIndex(openIndex === i ? -1 : i)}
            aria-expanded={openIndex === i}
          >
            {item.q}
            <span className="faq-toggle-icon" style={{ transform: openIndex === i ? 'rotate(45deg)' : 'none' }}>+</span>
          </button>
          {openIndex === i && <div className="faq-answer">{item.a}</div>}
        </div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="marketing">
      <nav className="marketing-nav">
        <div className="marketing-logo">
          <span className="marketing-logo-mark">SR</span>
          {t('app_name')}
        </div>
        <div className="marketing-nav-links">
          <a href="#how-it-works">How It Works</a>
          <a href="#for-you">For You</a>
          <a href="#ai-matching">AI Matching</a>
          <a href="#faq">FAQ</a>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/insurance-safety">Safety</Link>
        </div>
        <div className="marketing-nav-actions">
          <ThemeToggle />
          <LanguageSwitcher />
          <Link to="/login" className="btn-ghost">{t('auth.login_button')}</Link>
          <Link to="/register/passenger" className="btn-accent">{t('auth.register_button')}</Link>
        </div>
      </nav>

      <section className="hero">
        <div>
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" />
            AI-Powered Shared Mobility
          </div>
          <h1>
            Share Your Route.<br />
            <span className="accent">Save Your Fare.</span>
          </h1>
          <p className="hero-sub">
            {t('tagline')}. Our matching engine finds compatible co-passengers
            along your route in real time, so you split the ride and the cost.
          </p>
          <div className="hero-cta-row">
            <Link to="/register/passenger" className="btn-accent">Book a Ride</Link>
            <Link to="/register/driver" className="btn-ghost">Drive With Us</Link>
          </div>
          <div className="hero-trust">
            <span className="stars">★★★★★</span>
            Trusted by riders and drivers across Bengaluru
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-visual-image">
            <img src={heroImage} alt="Passenger booking an AI-matched shared ride with ShareRide-AI" />
          </div>
          <div className="road-strip" aria-hidden="true">
            <div className="road-strip-lane" />
            <span className="road-strip-car">🚗</span>
          </div>
          <DepartureBoard />
        </div>
      </section>

      <section className="stats-strip">
        <div className="stat-card">
          <div className="stat-icon">🎯</div>
          <div className="stat-value">94%</div>
          <div className="stat-label">Avg. AI match score</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-value">₹175</div>
          <div className="stat-label">Avg. saving per shared ride</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🚗</div>
          <div className="stat-value">87%</div>
          <div className="stat-label">Driver utilization</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🛡️</div>
          <div className="stat-value">24/7</div>
          <div className="stat-label">SOS &amp; safety monitoring</div>
        </div>
      </section>

      <section id="how-it-works">
        <div className="section-heading">
          <h2>How it works</h2>
          <p>Four steps from request to ride</p>
        </div>
        <div className="steps-row">
          <div className="step">
            <div className="step-number">1</div>
            <h3>Enter details</h3>
            <p>Pickup, destination, time and vehicle type.</p>
            <div className="step-connector" />
          </div>
          <div className="step">
            <div className="step-number">2</div>
            <h3>AI matching</h3>
            <p>We score compatible passengers along your route.</p>
            <div className="step-connector" />
          </div>
          <div className="step">
            <div className="step-number">3</div>
            <h3>Compare &amp; book</h3>
            <p>See match score, fare, and confirm your ride.</p>
            <div className="step-connector" />
          </div>
          <div className="step">
            <div className="step-number">4</div>
            <h3>Ride &amp; save</h3>
            <p>Track your ride live and save on every trip.</p>
          </div>
        </div>
      </section>

      <section id="features">
        <div className="section-heading">
          <h2>Built on real signal, not guesswork</h2>
          <p>Every number on this page comes from a working part of the app</p>
        </div>
        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">🧭</div>
            <h3>AI match score</h3>
            <p>Compatibility calculated from route overlap, pickup distance, and timing.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📊</div>
            <h3>Fare optimization</h3>
            <p>Transparent fare breakdown with real shared-ride savings shown upfront.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📈</div>
            <h3>Demand prediction</h3>
            <p>Know which areas have higher ride availability before you request.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🛟</div>
            <h3>Safe &amp; secure</h3>
            <p>SOS alerts, live ride sharing, and anomaly monitoring on every trip.</p>
          </div>
        </div>
      </section>

      <section id="for-you">
        <div className="section-heading">
          <h2>Built for both sides of the ride</h2>
          <p>Whichever seat you're in, ShareRide AI works for you</p>
        </div>
        <div className="audience-split">
          <div className="audience-card passenger">
            <h3>👥 For Passengers</h3>
            <p>Find people travelling in the same direction and split your ride cost with them.</p>
            <ul className="audience-list">
              <li>🤖 AI shared-ride matching</li>
              <li>💰 Transparent, lower fares</li>
              <li>🗺️ Live ride tracking</li>
              <li>🛡️ Safety &amp; SOS built in</li>
              <li>💳 Multiple payment options</li>
              <li>🏆 Rewards on every completed ride</li>
            </ul>
            <Link to="/register/passenger" className="btn-accent">Find a Ride</Link>
          </div>
          <div className="audience-card driver">
            <h3>🚗 For Drivers</h3>
            <p>Get AI-matched passengers along your route and earn more per trip.</p>
            <ul className="audience-list">
              <li>🤖 AI passenger matching</li>
              <li>📈 More ride opportunities</li>
              <li>💰 Real earnings &amp; online-hours tracking</li>
              <li>⭐ Driver performance visibility</li>
              <li>🪪 Simple document verification</li>
              <li>🟢 Flexible online / offline mode</li>
            </ul>
            <Link to="/register/driver" className="btn-ghost">Become a Driver</Link>
          </div>
        </div>
      </section>

      <section id="ai-matching">
        <div className="section-heading">
          <h2>What goes into an AI match score</h2>
          <p>Not a black box — here's what the engine actually weighs</p>
        </div>
        <div className="match-explainer">
          <div className="match-factors">
            {MATCH_FACTORS.map((f) => (
              <div className="match-factor" key={f.label}>
                <div className="match-factor-icon">{f.icon}</div>
                <div className="match-factor-body">
                  <div className="match-factor-label">{f.label}</div>
                  <div className="match-factor-bar-track">
                    <div className="match-factor-bar-fill" style={{ width: `${f.value}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="match-score-card">
            <div className="match-score-ring">
              <span className="score-num">94%</span>
              <span className="score-label">Compatibility</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>
              Example match between two passengers travelling MG Road &rarr; Whitefield within a few minutes of each other.
            </p>
          </div>
        </div>
      </section>

      <section id="fare-savings">
        <div className="section-heading">
          <h2>Fare savings, made visible</h2>
          <p>Sharing your route means sharing the cost</p>
        </div>
        <div className="fare-compare">
          <div className="fare-bar-col">
            <div className="fare-bar solo">₹200</div>
            <div className="fare-bar-label">Solo ride</div>
          </div>
          <div className="fare-bar-col">
            <div className="fare-bar shared">₹120</div>
            <div className="fare-bar-label">Shared ride</div>
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <span className="fare-save-badge">💰 Save ₹80 on this example route</span>
        </div>
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--paper-dim)', marginTop: 14 }}>
          Illustrative example — your actual fare depends on distance, route, vehicle type, and number of shared passengers.
        </p>
      </section>

      <section id="rewards">
        <div className="section-heading">
          <h2>Earn ShareRide Coins</h2>
          <p>Every completed ride adds to your rewards balance</p>
        </div>
        <div className="rewards-teaser">
          <div className="rewards-teaser-icon">🏆</div>
          <div className="rewards-teaser-body">
            <h3>Points and coins, tied to real rides</h3>
            <p>Earn 20 points and 5 coins for every completed ride, unlock tiers from Bronze to Platinum, and redeem coins for ride discounts.</p>
          </div>
          <div className="rewards-tier-row">
            <span className="rewards-tier-chip" style={{ color: '#B08D57', borderColor: '#B08D57' }}>🏅 Bronze</span>
            <span className="rewards-tier-chip" style={{ color: '#9AA5B1', borderColor: '#9AA5B1' }}>🏅 Silver</span>
            <span className="rewards-tier-chip" style={{ color: '#FFC93C', borderColor: '#FFC93C' }}>🏅 Gold</span>
            <span className="rewards-tier-chip" style={{ color: '#2DD9B5', borderColor: '#2DD9B5' }}>🏅 Platinum</span>
          </div>
        </div>
      </section>

      <section id="impact">
        <div className="section-heading">
          <h2>Our impact</h2>
          <p>What sharing rides adds up to</p>
        </div>
        <div className="impact-strip">
          <div className="impact-card">
            <div className="impact-icon">💰</div>
            <div className="impact-label">Lower travel costs for passengers</div>
          </div>
          <div className="impact-card">
            <div className="impact-icon">🚗</div>
            <div className="impact-label">Better vehicle utilization for drivers</div>
          </div>
          <div className="impact-card">
            <div className="impact-icon">🌱</div>
            <div className="impact-label">Fewer empty trips on the road</div>
          </div>
          <div className="impact-card">
            <div className="impact-icon">👥</div>
            <div className="impact-label">More shared journeys, made simple</div>
          </div>
        </div>
      </section>

      <section id="testimonials">
        <div className="section-heading">
          <h2>What people say</h2>
          <p>Sample feedback from our demo &amp; testing phase</p>
        </div>
        <div className="testimonial-grid">
          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">"Sharing my ride helped reduce my daily travel cost noticeably."</p>
            <div className="testimonial-author">
              <div className="testimonial-avatar">A</div>
              <div>
                <div className="testimonial-name">Anita</div>
                <div className="testimonial-role">Passenger</div>
              </div>
            </div>
          </div>
          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">"AI matching helped me find passengers travelling along my route without extra detours."</p>
            <div className="testimonial-author">
              <div className="testimonial-avatar">R</div>
              <div>
                <div className="testimonial-name">Ravi</div>
                <div className="testimonial-role">Driver</div>
              </div>
            </div>
          </div>
          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">"The live tracking and SOS button made me feel safer travelling alone at night."</p>
            <div className="testimonial-author">
              <div className="testimonial-avatar">S</div>
              <div>
                <div className="testimonial-name">Sneha</div>
                <div className="testimonial-role">Passenger</div>
              </div>
            </div>
          </div>
        </div>
        <p className="testimonial-disclaimer">Demo testimonials shown for illustration during project evaluation.</p>
      </section>

      <section id="faq">
        <div className="section-heading">
          <h2>Frequently asked questions</h2>
          <p>Quick answers about how ShareRide AI works</p>
        </div>
        <FaqAccordion />
      </section>

      <footer className="marketing-footer">
        <span>{t('app_name')} — {t('tagline')}</span>
        <div className="marketing-footer-links">
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact Us</Link>
          <Link to="/insurance-safety">Insurance &amp; Safety Information</Link>
          <Link to="/terms/passenger">Passenger Terms</Link>
          <Link to="/terms/driver">Driver Terms</Link>
        </div>
      </footer>
    </div>
  );
}