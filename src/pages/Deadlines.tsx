import { CalendarClock, AlertTriangle, Clock, CheckCircle2 } from 'lucide-react'

const DEADLINES = [
  {
    date: 'Feb 28, 2026',
    daysOut: 2,
    matter: 'Martinez Construction Inc.',
    task: 'Answer to complaint — Erie County Supreme Court',
    type: 'Court Filing',
    critical: true,
    note: 'Defendant\'s answer to lien foreclosure complaint. Draft 80% complete. Affirmative defenses: (1) defective notice, (2) payment dispute.'
  },
  {
    date: 'Mar 3, 2026',
    daysOut: 5,
    matter: 'Garcia v. Smith Auto Detail LLC',
    task: 'Pre-trial conference — Erie County Supreme Court, Part 19',
    type: 'Court Appearance',
    critical: true,
    note: 'Attend with client. Trial date likely set at conference. Estimate 2-day bench trial. Prep client testimony outline.'
  },
  {
    date: 'Mar 7, 2026',
    daysOut: 9,
    matter: 'Northeast Staffing Inc.',
    task: 'Non-compete agreement — client signature and delivery',
    type: 'Document Execution',
    critical: false,
    note: 'Departing employee must execute by Mar 7 per separation agreement terms. Lex confirmed NY enforceability standard met.'
  },
  {
    date: 'Mar 10, 2026',
    daysOut: 12,
    matter: 'Cornerstone Bakery LLC',
    task: 'Asset purchase agreement execution — closing date',
    type: 'Transaction Closing',
    critical: false,
    note: 'All reps and warranties finalized. UCC bulk sale notice sent Feb 14. No objections received. Wire instructions confirmed.'
  },
  {
    date: 'Mar 15, 2026',
    daysOut: 17,
    matter: 'BRT Holdings LLC',
    task: 'NY Biennial Statement — Department of State filing',
    type: 'Regulatory Filing',
    critical: false,
    note: 'NY LLC biennial statement due. $9 filing fee. Auto-reminder set. Lex flagged this proactively Feb 10.'
  },
  {
    date: 'Mar 20, 2026',
    daysOut: 22,
    matter: 'Riverside Properties LLC',
    task: 'Lease renewal notice response deadline — landlord',
    type: 'Contract Deadline',
    critical: false,
    note: 'Landlord must respond to tenant\'s renewal election by Mar 20 per lease §14.2. If no response, tenant position strengthens significantly.'
  },
  {
    date: 'Mar 31, 2026',
    daysOut: 33,
    matter: 'ABC Plumbing LLC',
    task: 'NY LLC publication requirement — final newspaper affidavit',
    type: 'Regulatory Filing',
    critical: false,
    note: 'Albany County Index publication run completes ~Mar 25. Collect affidavits from both newspapers. File Certificate of Publication with DOS.'
  },
]

const TYPE_COLOR: Record<string, string> = {
  'Court Filing': 'text-red-400 bg-red-500/10 border-red-500/20',
  'Court Appearance': 'text-red-400 bg-red-500/10 border-red-500/20',
  'Document Execution': 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  'Transaction Closing': 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  'Regulatory Filing': 'text-purple-400 bg-purple-500/10 border-purple-500/20',
  'Contract Deadline': 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
}

export default function Deadlines() {
  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <CalendarClock className="w-6 h-6 text-amber-400" />
          Upcoming Deadlines
        </h1>
        <p className="text-slate-400 text-sm mt-1">7 deadlines in the next 33 days · Lex monitors and alerts automatically</p>
      </div>

      {/* Critical alert banner */}
      <div className="bg-red-950/30 border border-red-800/40 rounded-2xl p-4 mb-6 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-red-300">2 critical deadlines within 5 days</p>
          <p className="text-xs text-red-400/70 mt-0.5">Martinez Construction answer due Feb 28 · Garcia pre-trial conference Mar 3</p>
        </div>
      </div>

      <div className="space-y-3">
        {DEADLINES.map((d) => (
          <div key={d.task} className={`bg-slate-900/60 border rounded-2xl p-5 ${d.critical ? 'border-red-800/40' : 'border-slate-800'}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1.5">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${TYPE_COLOR[d.type] || 'text-slate-400 bg-slate-800 border-slate-700'}`}>
                    {d.type}
                  </span>
                  {d.critical && (
                    <span className="text-xs font-bold text-red-400 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Urgent
                    </span>
                  )}
                </div>
                <p className="text-base font-bold text-white">{d.matter}</p>
                <p className="text-sm text-amber-300/80 mb-2">{d.task}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{d.note}</p>
              </div>
              <div className="text-right shrink-0 ml-4">
                <p className={`text-lg font-black ${d.daysOut <= 5 ? 'text-red-400' : d.daysOut <= 14 ? 'text-amber-400' : 'text-slate-300'}`}>
                  {d.daysOut}d
                </p>
                <p className="text-xs text-slate-500">{d.date}</p>
                <div className="flex items-center gap-1 mt-2 justify-end">
                  <Clock className="w-3 h-3 text-slate-600" />
                  <span className="text-xs text-slate-600">Lex tracking</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 bg-emerald-950/20 border border-emerald-800/30 rounded-2xl p-4 flex items-center gap-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        <p className="text-sm text-emerald-300">Lex monitors all matter deadlines and sends Slack alerts 7 days and 48 hours before each. No manual calendar entry needed.</p>
      </div>
    </div>
  )
}
