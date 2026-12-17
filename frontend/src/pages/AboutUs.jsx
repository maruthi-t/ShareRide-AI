// frontend/src/pages/AboutUs.jsx
// Standalone About Us page (not a homepage section). Static content,
// no backend call needed.

import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BackButton from '../components/BackButton.jsx';

// Founder photos: drop your own photo in as the same filename toS
// replace the placeholder avatar shown here.
import maruthiPhoto from '../assets/founders/maruthi-t.jpg';
import shamsuddenPhoto from '../assets/founders/shamsudden-khadri.jpg';
import kotiPhoto from '../assets/founders/koti-k.jpg';

const BENEFITS = [
  { icon: '🧭', title: 'Real-time AI matching', body: 'Compatible co-passengers found along your route, scored on route overlap, pickup distance, and timing - not a random pairing.' },
  { icon: '💰', title: 'Transparent, lower fares', body: 'Every fare is broken down up front. Shared rides cost roughly 35% less than booking a solo ride on the same route.' },
  { icon: '🗓️', title: 'Book ahead', body: 'Schedule a ride for a future date and time - the system reminds you and converts it into a live request as it approaches.' },
  { icon: '🛟', title: 'Built-in safety tools', body: 'One-tap SOS alerts your emergency contacts with your live location, on every single ride.' },
  { icon: '✅', title: 'Verified drivers only', body: 'Every driver uploads licence, RC book, insurance, ID, and photo - an admin reviews and approves each one before they can accept rides.' },
  { icon: '🌐', title: 'Multilingual by default', body: 'Available in English, Hindi, Kannada, Tamil, Telugu, and Malayalam, so the whole household can use it comfortably.' },
];

const FOUNDERS = [
  { name: 'Maruthi T', role: 'Founder', photo: maruthiPhoto },
  { name: 'Shamsudden Khadri', role: 'CO-Founder', photo: shamsuddenPhoto },
  { name: 'Koti K', role: 'CO-Founder', photo: kotiPhoto },
];

export default function AboutUs() {
  const { t } = useTranslation();

  return (
    <div className="about-page">
      <div className="about-page-nav">
        <BackButton fallback="/" style={{ marginBottom: 0 }} />
        <Link to="/" className="marketing-logo" style={{ fontSize: 14 }}>
          <span className="marketing-logo-mark">SR</span>
          {t('app_name')}
        </Link>
      </div>

      <div className="about-hero">
        <span className="legal-badge">ABOUT US</span>
        <h1>Smarter, shared journeys for every commute</h1>
        <p>
          ShareRide-AI was built to make everyday commutes cheaper and less wasteful.
          Instead of every rider booking a separate car, our AI matching engine finds
          people travelling similar routes at similar times and pairs them up - so the
          ride costs less, and the road carries fewer empty seats. Every number on this
          site - match score, fare savings, driver verification - comes from a real,
          working part of the platform.
        </p>
      </div>

      <div className="section-heading">
        <h2>What you get with ShareRide-AI</h2>
        <p>The facilities and benefits built into every ride</p>
      </div>
      <div className="about-benefit-grid">
        {BENEFITS.map((b, i) => (
          <div className="about-benefit-card" key={i}>
            <span className="icon">{b.icon}</span>
            <h4>{b.title}</h4>
            <p>{b.body}</p>
          </div>
        ))}
      </div>

      <div className="founders-section">
        <div className="section-heading">
          <h2>The team behind ShareRide-AI</h2>
          <p>Founders</p>
        </div>
        <div className="founders-grid">
          {FOUNDERS.map((f) => (
            <div className="founder-card" key={f.name}>
              <div className="founder-photo">
                <img src={f.photo} alt={f.name} />
              </div>
              <h4>{f.name}</h4>
              <div className="role">{f.role}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="legal-footnote" style={{ marginTop: 48, textAlign: 'center' }}>
        Have questions about ShareRide-AI? <Link to="/contact" style={{ color: 'var(--signal-yellow)' }}>Get in touch</Link>.
      </div>
    </div>
  );
}
