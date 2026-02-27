import { FileText, Scale, Clock, Tag } from 'lucide-react'

const RESEARCH = [
  {
    date: 'Feb 26, 2026 · 9:14 AM',
    matter: 'Martinez Construction Inc.',
    question: "NY mechanics lien perfection requirements — residential vs. commercial property. What constitutes proper notice to property owner?",
    summary: "NY Lien Law §11 requires notice of lien served on owner within 5 days of filing. Commercial property: service on registered agent or person in charge. Lex flagged that notice was served on tenant (not owner) — potential defect in lien perfection. Recommend obtaining proof of service and filing amended notice.",
    cites: ['NY Lien Law §11', 'NY Lien Law §9', 'Matter of Niagara Falls Power Co., 154 AD3d (4th Dept 2017)'],
    saved: true,
  },
  {
    date: 'Feb 25, 2026 · 3:41 PM',
    matter: 'Northeast Staffing Inc.',
    question: "Can NY courts enforce non-compete agreements after the 2024 FTC Non-Compete Rule? What is current enforceability standard in New York?",
    summary: "FTC Rule stayed by 5th Circuit (Aug 2024); not in effect nationally. NY non-competes still governed by NY common law reasonableness standard: (1) necessary to protect legitimate business interest, (2) reasonable in time/geography/scope, (3) not unduly burdensome. NY courts apply strict scrutiny — Lex recommends limiting to 12 months, 50-mile radius, and specifically defined competing activities.",
    cites: ['BDO Seidman v. Hirshberg, 93 NY2d 382 (1999)', 'NY Labor Law §202-k (pending)', 'Ryan LLC v. FTC, N.D. Texas (2024)'],
    saved: true,
  },
  {
    date: 'Feb 23, 2026 · 11:02 AM',
    matter: 'Cornerstone Bakery LLC',
    question: "UCC Article 9 — what is required for proper security interest attachment in an asset purchase? Bulk sale notice requirements in New York.",
    summary: "NY repealed its bulk sale statute in 1994 — no bulk sale notice required under NY UCC. However, UCC Article 6 still applies to sales of inventory by businesses engaged in selling goods. Article 9 attachment requires: (1) value given, (2) debtor has rights in collateral, (3) authenticated security agreement. Lex recommends UCC-1 filing with NYDOS to perfect security interest in acquired equipment and receivables.",
    cites: ['NY UCC Article 9 §9-203', 'NY UCC §9-310', 'NY UCC Article 6 (repealed 1994, NY)'],
    saved: true,
  },
  {
    date: 'Feb 22, 2026 · 2:17 PM',
    matter: 'BRT Holdings LLC',
    question: "NY LLC Act Section 509 — member buyout mechanisms for deadlocked LLC. What are the judicial dissolution standards in New York?",
    summary: "NY LLC Act §702 allows judicial dissolution when 'reasonably practicable' to continue is no longer the case. Courts look at: (1) deadlock among members, (2) acts of those in control that are illegal/fraudulent/oppressive. Lex recommends drafting buyout trigger clause keyed to defined deadlock event, with EBITDA-based valuation formula, to avoid judicial dissolution. Matter v. 1545 Ocean Ave. LLC (2d Dept 2010) is the leading case on reasonable expectations.",
    cites: ['NY LLC Act §702', 'NY LLC Act §509', 'Matter of 1545 Ocean Ave. LLC, 72 AD3d 121 (2010)'],
    saved: true,
  },
  {
    date: 'Feb 19, 2026 · 10:33 AM',
    matter: 'ABC Plumbing LLC',
    question: "NY LLC publication requirement — what newspapers qualify? What happens if publication requirement is missed?",
    summary: "NY LLC Act §206: within 120 days of formation, publish notice in two newspapers designated by county clerk for 6 consecutive weeks. Albany County designated newspapers: [Albany Times Union, Albany County Record]. Failure to publish: LLC's authority to do business suspended (§206(a)) — cannot maintain court action until cured. No time limit to cure — suspension lifts upon completion. Certificate of Publication must then be filed with DOS. Lex flagged: publication should begin ASAP given 120-day window.",
    cites: ['NY LLC Act §206', 'NY LLC Act §206(a)', 'Canaan v. Abdelnour, 176 AD3d 24 (2019)'],
    saved: false,
  },
  {
    date: 'Feb 18, 2026 · 4:55 PM',
    matter: 'Garcia v. Smith Auto Detail LLC',
    question: "Statute of limitations for breach of written contract in New York. Does partial payment restart the clock?",
    summary: "NY CPLR §213(2): 6-year SOL for breach of written contract. Accrual: date of breach, not discovery. Partial payment restarts SOL under NY General Obligations Law §17-101 — must be voluntary, unconditional payment of part of the debt. Lex confirmed: defendant's $5,000 partial payment in April 2023 is documented. If defendant raises SOL, GOL §17-101 provides strong counter-argument. Complaint timely filed.",
    cites: ['NY CPLR §213(2)', 'NY General Obligations Law §17-101', 'ACE Securities Corp. v. DB Structured Products, 25 NY3d 581 (2015)'],
    saved: true,
  },
]

export default function Research() {
  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <FileText className="w-6 h-6 text-amber-400" />
          Lex Research Log
        </h1>
        <p className="text-slate-400 text-sm mt-1">47 research queries logged · Every answer saved, searchable, citeable</p>
      </div>

      <div className="space-y-4">
        {RESEARCH.map((r) => (
          <div key={r.question} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-colors">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-3">
                <Scale className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-semibold text-amber-300/80">{r.matter}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {r.saved && <span className="text-xs text-emerald-400">✓ Saved</span>}
                <div className="flex items-center gap-1 text-xs text-slate-600">
                  <Clock className="w-3 h-3" />
                  {r.date}
                </div>
              </div>
            </div>
            <p className="text-sm font-semibold text-white mb-2 italic">"{r.question}"</p>
            <p className="text-xs text-slate-300 leading-relaxed mb-3">{r.summary}</p>
            <div className="flex flex-wrap gap-2">
              {r.cites.map((c) => (
                <span key={c} className="flex items-center gap-1 text-xs text-blue-300/70 bg-blue-900/20 border border-blue-700/20 px-2 py-0.5 rounded-full">
                  <Tag className="w-2.5 h-2.5" />
                  {c}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
