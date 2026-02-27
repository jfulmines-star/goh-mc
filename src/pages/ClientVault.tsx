import { useState } from 'react'
import { Building2, FileText, Scale, ChevronDown, Hash, Calendar, MapPin, DollarSign, Send, User, Download, ExternalLink, AlertTriangle } from 'lucide-react'

// ─── DATA ────────────────────────────────────────────────────────────────────

const CLIENTS = [
  {
    id: 'northgate',
    name: 'Northgate Holdings LLC',
    short: 'Northgate',
    type: 'New Jersey Domestic LLC',
    color: 'emerald' as const,
    attorney: 'BMB Legal Advisory',
    since: 'Nov 2025',
    entity: {
      ein: '83-2741956',
      fileNumber: 'NJ0420825',
      formed: 'October 14, 2025',
      state: 'New Jersey',
      county: 'Hudson',
      address: '412 Commerce Drive, Suite 200, Jersey City, NJ 07302',
      agent: 'CT Corporation System',
      cost: '$125.00',
      nextFiling: 'NJ Annual Report — October 14, 2026',
    },
    documents: [
      { name: 'Certificate of Formation', type: 'Formation', date: 'Oct 14, 2025', ref: 'NJ0420825', file: '/docs/northgate/certificate-of-formation.pdf' },
      { name: 'IRS EIN Assignment (CP575A)', type: 'Tax', date: 'Oct 16, 2025', ref: 'EIN 83-2741956', file: '/docs/northgate/irs-ein-cp575a.pdf' },
      { name: 'Operating Agreement', type: 'Formation', date: 'Oct 20, 2025', ref: 'NGH-OA-001', file: '/docs/northgate/operating-agreement.pdf' },
      { name: 'Hudson County Commercial Lease — 412 Commerce Dr.', type: 'Contract', date: 'Nov 1, 2025', ref: 'NGH-LSE-001', file: '/docs/northgate/commercial-lease-412-commerce.pdf' },
      { name: 'Hearthstone Realty — Complaint (Filed Feb 10, 2026)', type: 'Litigation', date: 'Feb 10, 2026', ref: 'HUD-L-0442-26', file: '/docs/northgate/hearthstone-complaint.pdf' },
      { name: 'Representation & Retainer Agreement', type: 'Engagement', date: 'Nov 3, 2025', ref: 'BMB-NGH-001', file: '/docs/shared/retainer-agreement-northgate.pdf' },
    ],
    complianceFlag: {
      title: 'Litigation — Answer Due',
      detail: 'Hearthstone Realty v. Northgate Holdings (HUD-L-0442-26). Answer to complaint due March 2, 2026. Holdover damages claim of $54,800. Ask Lex to prepare the defense strategy.',
    },
    seeds: [
      { role: 'user', text: "Hearthstone filed their complaint last week. Can you walk me through our strongest defenses on the holdover claim?" },
      { role: 'lex', text: `Reviewing Northgate Holdings' lease and the Hearthstone complaint.\n\nThe key tension here is between Hearthstone's holdover calculation and Northgate's right-of-first-refusal on renewal. Here's the defense architecture:\n\n**1. Holdover Damages Calculation Challenge**\nNJ holdover law permits a landlord to claim rent at double the monthly rate for each month of holdover — but only if the lease contains that provision *and* the landlord gave proper notice of intent to hold the tenant to the double-rent standard. If Hearthstone's lease is silent, the default is fair market rent. Pull the holdover clause and compare it against what they're claiming.\n\n**2. Right-of-First-Refusal Defense**\nIf the lease contains an ROFR on renewal and Hearthstone failed to present Northgate with a bona fide renewal offer before re-leasing or terminating, Northgate may have a breach of contract counterclaim that offsets or eliminates the holdover exposure.\n\n**3. Constructive Eviction / Landlord Breach**\nIf Northgate can document any failure of landlord obligations (HVAC, building systems, common area maintenance) during the holdover period, that cuts against the damages claim and potentially supports a counterclaim.\n\n**4. Acceptance of Rent = Waiver**\nIf Hearthstone accepted any rent payments during the alleged holdover period, NJ courts have held this creates a month-to-month tenancy, defeating the holdover claim entirely.\n\n**Immediate action:**\n- Pull the lease holdover clause verbatim\n- Confirm whether Hearthstone accepted any payments post-lease-expiration\n- Review the ROFR provision\n- Respond to discovery requests or assert them proactively\n\nWant me to draft the answer and affirmative defenses?` },
      { role: 'user', text: "Yes — draft the key affirmative defenses." },
      { role: 'lex', text: `Here are the affirmative defenses for the Northgate Holdings answer in Hearthstone Realty v. Northgate Holdings:\n\n---\n\n**FIRST DEFENSE — Failure to State a Claim**\nPlaintiff's complaint fails to state a claim upon which relief can be granted.\n\n**SECOND DEFENSE — Waiver**\nPlaintiff accepted rental payments from Defendant following the expiration of the subject lease, thereby waiving any right to treat Defendant as a holdover tenant and creating a month-to-month tenancy.\n\n**THIRD DEFENSE — Breach of Covenant of Quiet Enjoyment**\nPlaintiff materially breached the lease by failing to maintain the premises in accordance with its obligations thereunder, relieving Defendant of any liability for holdover damages.\n\n**FOURTH DEFENSE — Failure to Mitigate**\nPlaintiff failed to take reasonable steps to mitigate its alleged damages by seeking a replacement tenant for the subject premises.\n\n**FIFTH DEFENSE — Right of First Refusal**\nPlaintiff breached Defendant's contractual right of first refusal by failing to present Defendant with a bona fide written offer to renew the lease prior to the alleged holdover period, entitling Defendant to a set-off against any damages claimed.\n\n**SIXTH DEFENSE — Improper Holdover Damages Calculation**\nPlaintiff's claimed holdover damages exceed those permitted under the terms of the lease agreement and applicable New Jersey law.\n\n---\n\nRecommendation: pair with a counterclaim for breach of the ROFR clause if the facts support it. That flips the posture — Northgate is no longer just defending, it's going on offense.` },
    ],
  },
  {
    id: 'summit',
    name: 'Summit Technology Partners Inc.',
    short: 'Summit Tech',
    type: 'Delaware C-Corporation',
    color: 'indigo' as const,
    attorney: 'BMB Legal Advisory',
    since: 'Jan 2026',
    entity: {
      ein: '87-3920145',
      deFile: '7901244',
      formed: 'January 8, 2026',
      state: 'Delaware',
      agent: 'Registered Agents Inc.',
      agentAddress: '3500 S. DuPont Hwy, Dover, DE 19901',
      shares: '12,000,000 @ $0.00001 par',
      address: '88 Pine Street, Floor 14, New York, NY 10005',
      cost: '$209.00',
      nextFiling: 'DE Franchise Tax — March 1, 2027',
    },
    documents: [
      { name: 'Certificate of Incorporation', type: 'Formation', date: 'Jan 8, 2026', ref: 'DE 7901244', file: '/docs/summit/certificate-of-incorporation.pdf' },
      { name: 'IRS EIN Assignment (CP575A)', type: 'Tax', date: 'Jan 9, 2026', ref: 'EIN 87-3920145', file: '/docs/summit/irs-ein-cp575a.pdf' },
      { name: 'Bylaws', type: 'Formation', date: 'Jan 12, 2026', ref: 'STP-BY-001', file: '/docs/summit/bylaws.pdf' },
      { name: 'Founders Restricted Stock Purchase Agreements (2)', type: 'Corporate', date: 'Jan 15, 2026', ref: 'STP-RSPA-001/002', file: '/docs/summit/founders-rspa.pdf' },
      { name: 'Proprietary Information & Inventions Agreements (2)', type: 'Corporate', date: 'Jan 15, 2026', ref: 'STP-PIIA-001/002', file: '/docs/summit/piia-agreements.pdf' },
      { name: 'SAFE Agreement — Lead Investor', type: 'Investment', date: 'Draft — Feb 28, 2026', ref: 'STP-SAFE-001', file: '/docs/summit/safe-agreement-draft.pdf' },
      { name: 'Representation & Retainer Agreement', type: 'Engagement', date: 'Jan 10, 2026', ref: 'BMB-STP-001', file: '/docs/shared/retainer-agreement-summit.pdf' },
    ],
    complianceFlag: {
      title: 'SAFE Execution Deadline',
      detail: 'Lead investor requires executed SAFE by March 6, 2026. $500K, $6M post-money cap, 20% discount. Review with client before execution. Ask Lex to walk through the key terms.',
    },
    seeds: [
      { role: 'user', text: "Our lead investor wants the SAFE signed by March 6. $500K, $6M post-money cap, 20% discount. What do I need to go over with the founders before they sign?" },
      { role: 'lex', text: `Good timing to review before execution. Here are the five things your founders need to understand cold before signing:\n\n**1. Post-Money Cap vs. Pre-Money Cap — This is the big one**\nSummit's SAFE uses a *post-money* valuation cap — meaning the $6M cap *includes* all SAFE proceeds. So the $500K lead investment counts toward the cap, diluting founders more than a pre-money cap structure. At conversion, this SAFE gets ~8.3% of the company (500K ÷ 6M) before the discount. Make sure founders model this.\n\n**2. The 20% Discount — How It Interacts with the Cap**\nAt conversion, investors get the *lower* of (a) the cap price or (b) the price after applying the discount. If the Series A priced at $10M pre-money, the cap likely wins. If priced closer to $6M, the discount wins. Run the math for both scenarios.\n\n**3. MFN Clause — Are There Prior SAFEs?**\nIf Summit has issued any prior SAFEs (or issues future ones on better terms), a Most Favored Nation provision means this investor automatically gets the better terms. Confirm the cap table is clean — no prior SAFEs outstanding.\n\n**4. Pro-Rata Rights**\nDoes this SAFE include pro-rata rights to invest in future rounds? If so, founders are giving this investor an ongoing right to maintain their ownership percentage in every future round. That's a meaningful long-term concession.\n\n**5. Delaware Franchise Tax — Authorized Shares Method**\nWith 12M authorized shares at low par, the Authorized Shares method will produce a wildly inflated franchise tax (potentially $90K+). Before the March 2027 filing, Summit must use the APVC method instead. Flag this now or the founders will be blindsided.\n\nWant me to draft the Lex talking points memo for your client meeting?` },
      { role: 'user', text: "Yes — draft the talking points memo." },
      { role: 'lex', text: `**CLIENT MEMO — SUMMIT TECHNOLOGY PARTNERS INC.**\n**Re: SAFE Agreement — Key Terms to Understand Before Execution**\n**Date: [Date]** | Privileged & Confidential — Attorney-Client Communication\n\n---\n\n**OVERVIEW**\nYou are about to execute a Simple Agreement for Future Equity (SAFE) with your lead investor on the following terms: $500,000 investment, $6,000,000 post-money valuation cap, 20% discount rate. This memo summarizes the five items you should understand before signing.\n\n**1. YOUR OWNERSHIP AT CONVERSION**\nUsing the post-money cap: your investor will own approximately **8.33%** of Summit at Series A conversion (500K ÷ 6M), before accounting for the option pool. Model this in your cap table before you close additional SAFEs — each additional SAFE at this cap dilutes founders further.\n\n**2. DISCOUNT RATE — WHEN IT APPLIES**\nYour investor gets the *lower* of the cap price or the discounted Series A price. If your Series A prices Summit at $8M+, the cap wins. If your Series A comes in under $7.5M, the discount may produce a lower price and that's what applies. This matters for how hard you push your Series A valuation.\n\n**3. ADDITIONAL SAFE INVESTORS**\nYou may issue additional SAFEs to other investors. Each one should be issued on the same or worse terms for investors (higher cap, lower discount). Issuing a better deal to a later investor may trigger MFN rights for your lead. Confirm each new SAFE with counsel before closing.\n\n**4. YOUR DILUTION MATH BEFORE SERIES A**\nFounder 1 currently owns: _______ shares\nFounder 2 currently owns: _______ shares\nTotal issued: _______ shares\nAt a $6M cap with $500K invested, the SAFE investor's conversion shares = approximately 83,333+ shares (calculation depends on Series A price per share). Run this through your cap table model.\n\n**5. ANNUAL FILING — DELAWARE FRANCHISE TAX**\nYour first DE franchise tax is due March 1, 2027. With 12,000,000 authorized shares, using the default Authorized Shares method will generate a tax bill of $75,000+. You **must** use the Assumed Par Value Capital (APVC) method instead, which will reduce this to $400–$800. We will handle this filing for you.\n\n---\n*Questions? Call before you sign. This is not the document to execute without a 30-minute conversation.*` },
    ],
  },
]

const TYPE_COLOR: Record<string, string> = {
  Formation:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Tax:        'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Financial:  'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Engagement: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  Contract:   'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  Litigation: 'bg-red-500/10 text-red-400 border-red-500/20',
  Corporate:  'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  Investment: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
}

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function ClientVault() {
  const [selectedId, setSelectedId] = useState('northgate')
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([])
  const [seeded, setSeeded] = useState(false)
  const [input, setInput] = useState('')

  const client = CLIENTS.find(c => c.id === selectedId)!
  const isEmerald = client.color === 'emerald'

  const accent = isEmerald
    ? { text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/25', dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25' }
    : { text: 'text-indigo-400',  bg: 'bg-indigo-500/10',  border: 'border-indigo-500/25',  dot: 'bg-indigo-400',  badge: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25'  }

  const switchClient = (id: string) => {
    setSelectedId(id)
    setMobileView('chat')
    setDropdownOpen(false)
    setMessages([])
    setSeeded(false)
    setInput('')
  }

  const loadDemo = () => {
    setMessages(client.seeds.map(s => ({ role: s.role, text: s.text })))
    setSeeded(true)
  }

  const send = () => {
    if (!input.trim()) return
    const msg = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', text: msg }])
    setTimeout(() => {
      setMessages(prev => [...prev, {
        role: 'lex',
        text: `Reviewing ${client.name} matter context and applicable law… Let me pull the relevant analysis for you.`
      }])
    }, 700)
  }

  const renderText = (text: string) =>
    text.split('\n').map((line, i) => {
      const html = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      return (
        <p key={i}
          className={i > 0 && line === '' ? 'mt-2' : i > 0 ? 'mt-1' : ''}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )
    })

  return (
    <div className="flex h-[calc(100dvh-52px)] md:h-screen overflow-hidden bg-slate-950">

      {/* ── Left panel ── */}
      <div className={`${mobileView === 'list' ? 'flex' : 'hidden'} md:flex w-full md:w-[380px] border-r border-slate-800 flex-col overflow-hidden shrink-0`}>

        {/* Header + client picker */}
        <div className="px-5 py-4 border-b border-slate-800 shrink-0">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Client Vault</p>
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(o => !o)}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-semibold transition-colors ${accent.bg} ${accent.border} ${accent.text}`}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left">{client.short} — {client.name}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-slate-900 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                {CLIENTS.map(cl => {
                  const dotColor = cl.color === 'emerald' ? 'bg-emerald-400' : 'bg-indigo-400'
                  return (
                    <button key={cl.id} onClick={() => switchClient(cl.id)}
                      className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-800 transition-colors ${cl.id === selectedId ? 'bg-slate-800/60' : ''}`}
                    >
                      <div className={`w-2 h-2 rounded-full ${dotColor} shrink-0`} />
                      <div>
                        <p className="text-sm font-semibold text-white">{cl.name}</p>
                        <p className="text-xs text-slate-500">{cl.type}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable details */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* Entity card */}
          <div className={`rounded-xl border p-4 ${accent.bg} ${accent.border}`}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-xs text-slate-400 mb-0.5">{client.type}</p>
                <p className="text-sm font-black text-white">{client.name}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-bold ${accent.badge}`}>Active</span>
            </div>
            <div className="space-y-1.5 text-xs">
              {'ein' in client.entity && (
                <div className="flex items-center gap-1.5 text-slate-400"><Hash className="w-3 h-3" /> EIN: <span className="text-white font-mono">{client.entity.ein}</span></div>
              )}
              {'deFile' in client.entity && (
                <div className="flex items-center gap-1.5 text-slate-400"><Hash className="w-3 h-3" /> DE File #: <span className="text-white font-mono">{(client.entity as any).deFile}</span></div>
              )}
              {'fileNumber' in client.entity && (
                <div className="flex items-center gap-1.5 text-slate-400"><Hash className="w-3 h-3" /> File #: <span className="text-white font-mono">{(client.entity as any).fileNumber}</span></div>
              )}
              <div className="flex items-center gap-1.5 text-slate-400"><Calendar className="w-3 h-3" /> Formed: <span className="text-white">{client.entity.formed}</span></div>
              <div className="flex items-center gap-1.5 text-slate-400"><MapPin className="w-3 h-3" /> <span className="text-white">{client.entity.address}</span></div>
              <div className="flex items-center gap-1.5 text-slate-400"><DollarSign className="w-3 h-3" /> Formation: <span className="text-white font-medium">{client.entity.cost}</span></div>
              {'nextFiling' in client.entity && client.entity.nextFiling && (
                <div className="flex items-center gap-1.5 text-amber-400"><Calendar className="w-3 h-3" /> Next filing: <span className="font-medium">{client.entity.nextFiling}</span></div>
              )}
              {'shares' in client.entity && (
                <div className="flex items-center gap-1.5 text-slate-400"><Scale className="w-3 h-3" /> Shares: <span className="text-white">{(client.entity as any).shares}</span></div>
              )}
            </div>
          </div>

          {/* Attorney */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Attorney of Record</p>
            <p className="text-sm font-semibold text-white">{client.attorney}</p>
            <p className="text-xs text-slate-600 mt-1">Engaged since {client.since}</p>
          </div>

          {/* Compliance flag */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <p className="text-xs font-bold text-amber-400 uppercase tracking-wide">Action Required</p>
            </div>
            <p className="text-xs font-semibold text-amber-300 mb-1">{client.complianceFlag.title}</p>
            <p className="text-xs text-amber-200/80 leading-relaxed">{client.complianceFlag.detail}</p>
          </div>

          {/* Document vault */}
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2.5">Document Vault</p>
            <div className="space-y-2">
              {client.documents.map(doc => (
                <div key={doc.name} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{doc.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{doc.date} · {doc.ref}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-1.5 py-0.5 rounded border font-medium shrink-0 ${TYPE_COLOR[doc.type] || 'bg-slate-700 text-slate-400 border-slate-600'}`}>{doc.type}</span>
                  </div>
                  <div className="flex gap-2 mt-2 pt-2 border-t border-slate-800">
                    <a href={doc.file} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 transition-colors px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
                      <ExternalLink className="w-3 h-3" /> View
                    </a>
                    <a href={doc.file} download
                      className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 transition-colors px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
                      <Download className="w-3 h-3" /> Download
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Mobile: tap to open Lex chat for this client */}
        <div className="md:hidden px-4 py-3 border-t border-slate-800 shrink-0">
          <button
            onClick={() => setMobileView('chat')}
            className="w-full py-3 rounded-xl bg-amber-600/20 border border-amber-700/30 text-sm text-amber-400 hover:bg-amber-600/30 transition-colors font-semibold flex items-center justify-center gap-2"
          >
            <Scale className="w-4 h-4" /> Ask Lex about {client.name}
          </button>
        </div>
      </div>

      {/* ── Right panel — Lex Chat ── */}
      <div className={`${mobileView === 'chat' ? 'flex' : 'hidden'} md:flex flex-1 flex-col overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-slate-800 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileView('list')} className="md:hidden mr-1 p-1 rounded-lg hover:bg-slate-800 transition-colors">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <Scale className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-bold text-white">Ask Lex</span>
            <span className="text-xs text-slate-500 hidden sm:inline">· {client.name} context loaded</span>
          </div>
          {!seeded && (
            <button onClick={loadDemo}
              className="text-xs bg-amber-500/10 border border-amber-500/25 text-amber-400 hover:bg-amber-500/20 px-3 py-1.5 rounded-lg transition-colors font-medium">
              Load demo conversation
            </button>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <Scale className="w-8 h-8 text-amber-400/30 mb-3" />
              <p className="text-sm font-semibold text-slate-400">Lex is ready</p>
              <p className="text-xs text-slate-600 mt-1 max-w-xs">{client.name} matter context is loaded. Ask anything — defense strategy, filing requirements, deadlines, deal terms.</p>
              <div className="mt-5 flex flex-wrap gap-2 justify-center">
                {client.id === 'northgate' ? (
                  <>
                    <button onClick={() => setInput("What are our strongest affirmative defenses against Hearthstone's holdover claim?")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">Holdover defenses</button>
                    <button onClick={() => setInput("Draft a demand letter to Hearthstone disputing the holdover calculation.")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">Draft demand letter</button>
                    <button onClick={() => setInput("What discovery should we serve on Hearthstone?")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">Discovery strategy</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setInput("Walk me through the Summit SAFE terms — what do my founders need to know?")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">SAFE terms briefing</button>
                    <button onClick={() => setInput("What is Summit's Delaware franchise tax exposure and how do we minimize it?")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">DE franchise tax</button>
                    <button onClick={() => setInput("What else do Summit's founders need to have in place before the Series A?")}
                      className="text-xs bg-slate-900 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors">Series A prep checklist</button>
                  </>
                )}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'lex' && (
                <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Scale className="w-3.5 h-3.5 text-amber-400" />
                </div>
              )}
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-tr-sm'
                  : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-sm'
              }`}>
                {renderText(msg.text)}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-300" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-slate-800 shrink-0">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 focus-within:border-slate-500 transition-colors">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder={`Ask Lex about ${client.short} — strategy, filings, deal terms…`}
              className="flex-1 bg-transparent text-sm text-white placeholder-slate-600 outline-none"
            />
            <button onClick={send} disabled={!input.trim()}
              className="text-amber-400 hover:text-amber-300 disabled:opacity-30 transition-colors">
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-600 mt-1.5 text-center">Lex has full context of {client.name} matter and applicable law</p>
        </div>
      </div>
    </div>
  )
}
