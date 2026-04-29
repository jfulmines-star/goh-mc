const GLOSSARY = [
  { term: 'Stripe', def: 'Payment processor. Handles resident charges and provider payouts.' },
  { term: 'Stripe Connect', def: "Stripe's marketplace payout system. Providers must complete onboarding to receive earnings." },
  { term: 'Supabase', def: 'Database of record. All residents, providers, bookings, and photos live here.' },
  { term: 'Vapi', def: 'Phone AI platform. Powers Scout calls.' },
  { term: 'Scout', def: "GoH's AI phone agent. Residents call to book via voice." },
  { term: 'PostHog', def: 'Analytics platform. Tracks user behavior and funnel metrics.' },
  { term: 'Vercel', def: 'Hosting platform. Deploys gameofhomes.app and mc.gameofhomes.app.' },
  { term: 'EAS', def: 'Expo Application Services. Builds iOS and Android app binaries.' },
  { term: 'GMV', def: "Gross Merchandise Volume. Total dollars residents paid. Not GoH's revenue." },
  { term: 'Take Rate', def: "GoH's platform fee (15%). GoH revenue = GMV × 0.15." },
  { term: 'Gamertag', def: "Provider's display alias shown to residents. Real names never shown to residents." },
  { term: 'Bloom', def: 'Post-service message sent to residents after job completion (review + referral prompt).' },
  { term: 'Geo Flag', def: "Alert when a provider's after-photo was taken >150m from the job address." },
  { term: 'Pending Approval', def: 'Booking status after provider submits after-photos. Charge fires at this step.' },
  { term: 'httpOnly Cookie', def: 'Browser cookie inaccessible to JavaScript. Used for MC session auth.' },
  { term: 'HMAC', def: 'Cryptographic signature used to verify session cookie authenticity.' },
];

export function GlossaryTab() {
  return (
    <div style={{ padding: '24px', maxWidth: 800 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: '#111827' }}>Glossary</h2>
      <p style={{ margin: '0 0 20px', fontSize: 13, color: '#6b7280' }}>Key terms and systems used in GoH Mission Control</p>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f9fafb' }}>
              <th style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: '#6b7280', textAlign: 'left', borderBottom: '1px solid #e5e7eb', textTransform: 'uppercase', letterSpacing: '0.08em', width: 180 }}>Term</th>
              <th style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: '#6b7280', textAlign: 'left', borderBottom: '1px solid #e5e7eb', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Definition</th>
            </tr>
          </thead>
          <tbody>
            {GLOSSARY.map((item, i) => (
              <tr key={item.term} style={{ borderBottom: i < GLOSSARY.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                <td style={{ padding: '12px 16px', fontSize: 13, fontWeight: 700, color: '#111827', verticalAlign: 'top' }}>
                  {item.term}
                </td>
                <td style={{ padding: '12px 16px', fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                  {item.def}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
