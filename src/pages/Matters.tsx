import { Briefcase, Circle } from 'lucide-react'
import { DEMO_CONFIG } from '../config'

const STATUS_COLOR: Record<string, string> = {
  Active: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  Pending: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  Closing: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  Urgent: 'text-red-400 bg-red-500/10 border-red-500/20',
}

const MATTERS = [
  {
    id: 'JPT-2026-001',
    client: 'Martinez Construction Inc.',
    type: "Mechanic's Lien Defense",
    status: 'Urgent',
    opened: 'Jan 14, 2026',
    nextAction: 'Answer to complaint due Feb 28 — draft in progress',
    area: 'Commercial Litigation',
    note: 'Property owner disputing $38,500 lien on commercial renovation. Lien perfected Nov 2025.',
  },
  {
    id: 'JPT-2026-002',
    client: 'Cornerstone Bakery LLC',
    type: 'Asset Purchase Agreement',
    status: 'Closing',
    opened: 'Jan 28, 2026',
    nextAction: 'Purchase agreement execution scheduled Mar 10',
    area: 'Business Transactions',
    note: 'Client acquiring rival bakery. Deal value $280K. Asset sale — UCC Article 9 bulk transfer considerations.',
  },
  {
    id: 'JPT-2026-003',
    client: 'Garcia v. Smith Auto Detail LLC',
    type: 'Breach of Contract — Plaintiff',
    status: 'Active',
    opened: 'Dec 3, 2025',
    nextAction: 'Pre-trial conference Mar 3, Erie County Supreme Court',
    area: 'Commercial Litigation',
    note: '$45,200 claim for failure to pay on completed detailing services contract. Discovery closed.',
  },
  {
    id: 'JPT-2026-004',
    client: 'Northeast Staffing Inc.',
    type: 'Employment — Non-Compete / Separation',
    status: 'Pending',
    opened: 'Feb 10, 2026',
    nextAction: 'Non-compete agreement — client signature deadline Mar 7',
    area: 'Employment Law',
    note: 'Departing VP of Sales. NY post-2024 FTC rule analysis complete. Agreement narrowly tailored for NY enforceability.',
  },
  {
    id: 'JPT-2026-005',
    client: 'BRT Holdings LLC',
    type: 'Operating Agreement — Amendment',
    status: 'Active',
    opened: 'Feb 3, 2026',
    nextAction: 'Draft amendment — member buyout provision',
    area: 'Business Formation / Governance',
    note: 'Three-member LLC, deadlock situation. Drafting buyout trigger and valuation mechanism under NY LLC Act §509.',
  },
  {
    id: 'JPT-2026-006',
    client: 'Riverside Properties LLC',
    type: 'Commercial Lease — Renewal Dispute',
    status: 'Active',
    opened: 'Jan 20, 2026',
    nextAction: 'Renewal option election notice — landlord response due Mar 20',
    area: 'Real Estate / Commercial',
    note: 'Tenant exercised 5-year renewal at fixed rate. Landlord contesting notice timing. Review lease §14.2 for ambiguity.',
  },
  {
    id: 'JPT-2025-047',
    client: 'Western NY Med Group PLLC',
    type: 'Professional Services Agreement',
    status: 'Active',
    opened: 'Nov 12, 2025',
    nextAction: 'Annual contract review — physician compensation structure',
    area: 'Healthcare / Contracts',
    note: 'Group practice. Annual MSA review. NY Stark Law equivalent analysis for in-office referrals. No Lex-flagged issues.',
  },
  {
    id: 'JPT-2025-039',
    client: 'ABC Plumbing LLC',
    type: 'Business Formation — NY LLC',
    status: 'Closing',
    opened: 'Oct 5, 2025',
    nextAction: 'Articles of Organization — final publication requirement (Albany County)',
    area: 'Business Formation',
    note: 'NY LLC formed Oct 2025. Publication requirement (NY LLC Act §206) — 6-week newspaper run in progress. Estimated close Mar 2026.',
  },
]

export default function Matters() {
  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-amber-400" />
            Active Matters
          </h1>
          <p className="text-slate-400 text-sm mt-1">8 open matters · {DEMO_CONFIG.prospectName}</p>
        </div>
      </div>

      <div className="space-y-3">
        {MATTERS.map((m) => (
          <div key={m.id} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-colors">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <span className="text-xs font-mono text-slate-600">{m.id}</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${STATUS_COLOR[m.status]}`}>
                    {m.status}
                  </span>
                  <span className="text-xs text-slate-500">{m.area}</span>
                </div>
                <p className="text-base font-bold text-white">{m.client}</p>
                <p className="text-sm text-amber-300/80 mb-2">{m.type}</p>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">{m.note}</p>
                <div className="flex items-center gap-2">
                  <Circle className="w-2 h-2 text-amber-400 fill-amber-400 shrink-0" />
                  <p className="text-xs text-slate-300">{m.nextAction}</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-slate-600">Opened</p>
                <p className="text-xs text-slate-400">{m.opened}</p>
                <button className="mt-3 text-xs text-amber-400 hover:text-amber-300 transition-colors">
                  Ask Lex →
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
