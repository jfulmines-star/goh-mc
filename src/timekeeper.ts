// ── Timekeeper utility ────────────────────────────────────────────────────────
export type TimeEntry = {
  id: string
  clientId: string
  date: string
  hours: number
  description: string
  status: 'unbilled' | 'billed'
  createdAt: number
}

export type ParsedTimeCommand = {
  clientId: string
  clientName: string
  hours: number
  description: string
}

const STORAGE_KEY = 'bmb_timekeeper'
export const UPDATE_EVENT = 'timekeeper-updated'

export const CLIENT_SHORT: Record<string, string> = {
  northgate: 'Northgate', summit: 'Summit Tech', wellington: 'Wellington',
  eastbrook: 'Eastbrook', crestview: 'Crestview', meridian: 'Meridian', pinecrest: 'Pinecrest',
}

export const CLIENT_FULL: Record<string, string> = {
  northgate:  'Northgate Holdings LLC',
  summit:     'Summit Technology Partners Inc.',
  wellington: 'Wellington Contractors LLC',
  eastbrook:  'Eastbrook Distribution Inc.',
  crestview:  'Crestview Medical Group LLC',
  meridian:   'Meridian Capital Advisors LLC',
  pinecrest:  'Pinecrest Hospitality Group Inc.',
}

export const CLIENT_IDS = Object.keys(CLIENT_SHORT)

const ALIASES: Record<string, string> = {
  'northgate': 'northgate', 'northgate holdings': 'northgate',
  'summit': 'summit', 'summit tech': 'summit', 'summit technology': 'summit',
  'summit technology partners': 'summit',
  'wellington': 'wellington', 'wellington contractors': 'wellington',
  'eastbrook': 'eastbrook', 'eastbrook distribution': 'eastbrook',
  'crestview': 'crestview', 'crestview medical': 'crestview', 'crestview medical group': 'crestview',
  'meridian': 'meridian', 'meridian capital': 'meridian', 'meridian capital advisors': 'meridian',
  'pinecrest': 'pinecrest', 'pinecrest hospitality': 'pinecrest', 'pinecrest hospitality group': 'pinecrest',
}

export function getEntries(): TimeEntry[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') }
  catch { return [] }
}

function save(entries: TimeEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  window.dispatchEvent(new Event(UPDATE_EVENT))
}

export function addEntry(e: Omit<TimeEntry, 'id' | 'createdAt'>): TimeEntry {
  const entry: TimeEntry = { ...e, id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, createdAt: Date.now() }
  const all = getEntries(); all.push(entry); save(all); return entry
}

export function updateEntry(id: string, patch: Partial<TimeEntry>) {
  const all = getEntries(); const i = all.findIndex(e => e.id === id)
  if (i !== -1) { all[i] = { ...all[i], ...patch }; save(all) }
}

export function deleteEntry(id: string) { save(getEntries().filter(e => e.id !== id)) }

export function getAllClientHours(): Record<string, { billed: number; unbilled: number }> {
  const out: Record<string, { billed: number; unbilled: number }> = {}
  for (const e of getEntries()) {
    if (!out[e.clientId]) out[e.clientId] = { billed: 0, unbilled: 0 }
    out[e.clientId][e.status] += e.hours
  }
  return out
}

export function parseTimeCommand(input: string): ParsedTimeCommand | null {
  const lower = input.toLowerCase().trim()
  const m = lower.match(
    /(?:bill|log|record|add|track|enter|charge)\s+(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)?\s+(?:to|for|on)\s+([a-z][a-z\s]*)(?:\s+(?:for|on|re[:\s]|[-])\s*(.+))?$/
  )
  if (!m) return null
  const hours = parseFloat(m[1])
  if (isNaN(hours) || hours <= 0 || hours > 24) return null
  const raw = m[2].trim().replace(/\s+/g, ' ')
  const desc = m[3]?.trim() || ''
  let clientId = ALIASES[raw]
  if (!clientId) {
    for (const [alias, id] of Object.entries(ALIASES)) {
      if (raw.startsWith(alias) || alias.startsWith(raw)) { clientId = id; break }
    }
  }
  if (!clientId) return null
  return { clientId, clientName: CLIENT_FULL[clientId], hours, description: desc }
}

export function seedIfEmpty() {
  if (getEntries().length > 0) return
  const seed: Omit<TimeEntry, 'id' | 'createdAt'>[] = [
    { clientId: 'northgate',  date: '2026-02-03', hours: 6,  description: 'Initial case assessment — holdover defenses research',   status: 'billed'   },
    { clientId: 'northgate',  date: '2026-02-10', hours: 8,  description: 'Answer draft — NJ landlord-tenant law research',          status: 'billed'   },
    { clientId: 'northgate',  date: '2026-02-18', hours: 10, description: 'Affirmative defenses memo, ROFR clause analysis',         status: 'billed'   },
    { clientId: 'northgate',  date: '2026-02-24', hours: 8,  description: 'Answer revisions and client review session',              status: 'unbilled' },
    { clientId: 'summit',     date: '2026-02-04', hours: 6,  description: 'SAFE agreement review and cap table analysis',            status: 'billed'   },
    { clientId: 'summit',     date: '2026-02-12', hours: 7,  description: 'Founder RSPAs, PIIAs, DE filings',                       status: 'billed'   },
    { clientId: 'summit',     date: '2026-02-19', hours: 5,  description: 'Investor term sheet review and SAFE structuring',         status: 'billed'   },
    { clientId: 'summit',     date: '2026-02-25', hours: 6,  description: 'Pre-closing SAFE review and client talking points',       status: 'unbilled' },
    { clientId: 'wellington', date: '2026-02-06', hours: 5,  description: 'NJ mechanics lien analysis and notice of intent',         status: 'billed'   },
    { clientId: 'wellington', date: '2026-02-14', hours: 7,  description: 'Lien filing prep and Bergen County research',             status: 'billed'   },
    { clientId: 'wellington', date: '2026-02-25', hours: 4,  description: 'Lien deadline memo and client advisories',                status: 'unbilled' },
    { clientId: 'eastbrook',  date: '2026-02-05', hours: 5,  description: 'Asset purchase agreement — initial draft',               status: 'billed'   },
    { clientId: 'eastbrook',  date: '2026-02-17', hours: 5,  description: 'UCC bulk transfer compliance, vendor assignments',        status: 'billed'   },
    { clientId: 'eastbrook',  date: '2026-02-24', hours: 2,  description: 'Pre-closing checklist and final document review',         status: 'unbilled' },
    { clientId: 'crestview',  date: '2026-02-09', hours: 4,  description: 'NJ professional LLC operating agreement draft',          status: 'billed'   },
    { clientId: 'crestview',  date: '2026-02-18', hours: 4,  description: 'Buy-sell provisions, disability/death trigger clauses',   status: 'billed'   },
    { clientId: 'crestview',  date: '2026-02-26', hours: 3,  description: 'Member execution prep and compliance review',             status: 'unbilled' },
    { clientId: 'meridian',   date: '2026-02-03', hours: 8,  description: 'Investment advisor agreement review and compliance memo', status: 'billed'   },
    { clientId: 'meridian',   date: '2026-02-11', hours: 7,  description: 'Governance documents — board resolutions, consents',     status: 'billed'   },
    { clientId: 'meridian',   date: '2026-02-20', hours: 7,  description: 'Regulatory review and Form ADV analysis',                status: 'billed'   },
    { clientId: 'pinecrest',  date: '2026-02-10', hours: 3,  description: 'Business formation and NJ licensing review',             status: 'billed'   },
    { clientId: 'pinecrest',  date: '2026-02-19', hours: 2,  description: 'Franchise disclosure analysis',                          status: 'billed'   },
    { clientId: 'pinecrest',  date: '2026-02-25', hours: 2,  description: 'Liquor license application review',                      status: 'unbilled' },
  ]
  let t = Date.now() - seed.length * 1000
  for (const e of seed) {
    const all = getEntries()
    all.push({ ...e, id: `seed-${t}`, createdAt: t++ })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  }
  window.dispatchEvent(new Event(UPDATE_EVENT))
}
