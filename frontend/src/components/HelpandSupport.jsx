// frontend/src/components/HelpAndSupport.jsx
//
// Lives inside Profile > Settings. FAQ content below is written
// against features that actually exist in this app (not generic
// ride-hailing filler) - each answer should stay accurate to the real
// backend behavior if that behavior ever changes.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const SUPPORT_EMAIL = 'sharerideai@gmail.com';

const PASSENGER_FAQ = [
  { q: 'How does AI shared-ride matching work?', a: 'When you book a Shared ride, the matching engine scores other passengers heading a similar way using pickup proximity, route overlap, destination similarity, and travel-time compatibility. You see the resulting match score before confirming.' },
  { q: 'How is my fare calculated?', a: 'Fare is based on real distance and estimated time for your route, with a lower per-km rate applied for Shared rides than Normal rides. You can compare all vehicle types side-by-side before booking.' },
  { q: 'Can I save places like Home or Work?', a: 'Yes - tap "+ Save this place" after selecting a pickup or destination. Saved places show up as quick-select chips the next time you book.' },
  { q: 'How do I pay for my ride?', a: 'Once your ride is completed, a "Pay [amount] now" button appears using a real Razorpay checkout (supports UPI apps and cards). You can also pay your driver directly by scanning the UPI QR code they show you.' },
  { q: 'What are ShareRide Coins and how do I earn them?', a: 'You earn 20 reward points and 5 coins for every ride you complete - these numbers come directly from your real ride history, not a fixed bonus. Coins can be redeemed for ride discounts under Profile > Rewards & Coins.' },
  { q: 'How do I mark a driver as a favorite?', a: 'Tap the heart icon next to your driver\'s name on an active ride. Manage your saved drivers under Profile > Favorite Drivers.' },
  { q: 'Is my rating visible to drivers?', a: 'Only if you leave "Show my rating to others" turned on in Settings. If you turn it off, drivers matched with you will see "Rating hidden by user" instead of your stars.' },
  { q: 'What do I do if I need help during a ride?', a: 'Use the SOS button in the Safety Center. It logs the alert and, if you\'ve added emergency contacts, emails them automatically.' },
  { q: 'Can I share my live location with someone?', a: 'Yes - on an active ride, tap "Share live location" to generate a real link anyone can open to see your ride\'s status, without needing an account. This only appears if you\'ve left the setting on in Settings > Privacy.' },
  { q: 'How do I apply a coupon code?', a: 'Enter it in the "Have a coupon code?" field on the booking screen, or tap one of the offer chips shown above it if any are available.' },
];

const DRIVER_FAQ = [
  { q: 'How do I go online to start receiving ride requests?', a: 'Tap "Go Online" on your Dashboard. This is a real toggle - it opens a timed session in the background so your online hours and earnings-per-hour are calculated from actual elapsed time, not estimated.' },
  { q: 'How is my Acceptance Rate calculated?', a: 'It\'s the number of rides you\'ve accepted divided by the number of distinct rides that have ever appeared in your available-rides list, tracked from the day this feature was added onward.' },
  { q: 'How is my Cancellation Rate calculated?', a: 'It only counts rides that YOU cancelled after accepting them - a passenger cancelling a ride assigned to you does not count against your rate.' },
  { q: 'How do I get paid for a ride?', a: 'After completing a ride, a real scannable UPI QR code is generated for the passenger to pay you directly - add a UPI ID under Profile > Payment Methods first. Your Wallet also shows a withdrawable balance based on real completed-ride earnings; requesting a withdrawal records it here, though no automatic bank transfer happens yet in this version of the app.' },
  { q: 'What documents do I need to upload?', a: 'Driving Licence, RC Book, Insurance, ID Proof, and a vehicle Photo. Licence and Insurance also accept an expiry date - you\'ll see a warning here and in Settings once one is close to expiring.' },
  { q: 'How are ride requests matched to me?', a: 'You only see requests matching your registered vehicle type. Each request shows the passenger\'s name and rating, real distance from your current location to the pickup point, and a ₹/km figure to help you judge the trip.' },
  { q: 'What does my Performance card show?', a: 'Real Acceptance Rate, Cancellation Rate, today\'s online hours, and earnings-per-hour - all computed from your actual ride and session history, shown on your Dashboard.' },
  { q: 'How do ShareRide Coins work for drivers?', a: 'Same as passengers - 20 points and 5 coins per completed ride - but redemption options are driver-relevant (a wallet bonus or priority ride matching) instead of ride discounts.' },
  { q: 'Can passengers see my rating?', a: 'Only if you leave "Show my rating to others" on in Settings. Turn it off and passengers matched with you will see "Rating hidden by user" instead.' },
  { q: 'What if I have a safety concern during a ride?', a: 'Use the SOS button in the Safety Center, same as passengers. It logs the alert and can notify your emergency contacts by email if you\'ve added any.' },
];

function FaqAccordion({ items }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <div>
      {items.map((item, i) => (
        <div key={item.q} style={{ borderBottom: '1px solid var(--line)' }}>
          <button
            type="button"
            onClick={() => setOpenIndex(openIndex === i ? null : i)}
            style={{
              width: '100%', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer',
              padding: '12px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              fontSize: 13, fontWeight: 600, color: 'var(--paper)',
            }}
          >
            {item.q}
            <span style={{ fontSize: 16, color: 'var(--paper-dim)', marginLeft: 10, transform: openIndex === i ? 'rotate(45deg)' : 'none' }}>+</span>
          </button>
          {openIndex === i && (
            <p style={{ fontSize: 12.5, color: 'var(--paper-dim)', lineHeight: 1.6, padding: '0 4px 12px' }}>{item.a}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export default function HelpAndSupport() {
  const { user } = useAuth();
  const isDriver = user?.role === 'DRIVER';
  const faqItems = isDriver ? DRIVER_FAQ : PASSENGER_FAQ;
  const termsPath = isDriver ? '/terms/driver' : '/terms/passenger';

  return (
    <div>
      <div className="label" style={{ marginBottom: 8 }}>
        {isDriver ? 'Driver FAQ' : 'Passenger FAQ'}
      </div>
      <div className="card" style={{ marginBottom: 16, padding: '4px 12px' }}>
        <FaqAccordion items={faqItems} />
      </div>

      <p style={{ fontSize: 11.5, color: 'var(--paper-dim)', marginBottom: 16 }}>
        Didn't find your answer? Our AI assistant can help with account-specific questions any time.
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto', padding: '10px 16px', fontSize: 12.5 }}
          onClick={() => window.dispatchEvent(new CustomEvent('shareride:open-chat'))}
        >
          💬 Chat with AI Assistant
        </button>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="btn-secondary"
          style={{ width: 'auto', padding: '10px 16px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
        >
          ✉️ Email {SUPPORT_EMAIL}
        </a>
      </div>

      <div className="label" style={{ marginBottom: 8 }}>Policies</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Link to="/insurance-safety" style={{ fontSize: 13, color: 'var(--transit-mint)' }}>
          🛡️ Insurance &amp; Safety Policy - how coverage works today (and what's planned)
        </Link>
        <Link to={termsPath} style={{ fontSize: 13, color: 'var(--transit-mint)' }}>
          📄 {isDriver ? 'Driver' : 'Passenger'} Terms &amp; Conditions
        </Link>
      </div>
    </div>
  );
}