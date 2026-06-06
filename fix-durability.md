
## 2026-06-06 — v2 Redesign Session

### FIX-001: vercel deploy uses remote build, not local
**Root cause**: `vercel deploy` triggers a remote Vercel build from git HEAD. Uncommitted local changes are invisible.
**Fix**: Always use `vercel build --prod` then `vercel deploy --prod --prebuilt`
**Verify**: `curl -s https://goh-mc.vercel.app | grep -o 'index-[A-Za-z0-9]*.js'` must match `.vercel/output/static/assets/index-*.js`

### FIX-002: DrawerShell phantom X button on initial render
**Root cause**: DrawerShell always portalled to document.body even when closed. Closed drawer at left:300 with translateX(-100%) still rendered its close button in the viewport.
**Fix**: `if (!isOpen) return null` — don't portal when closed.
**Verify**: Load dashboard, confirm no X button visible before opening any drawer.

### FIX-003: API envelope mismatch in getRevenue / getAnalytics
**Root cause**: Endpoints return `{ data: {...}, cached, cacheAgeSeconds }` but client typed as if unwrapped. `data.summary` was actually `undefined`.
**Fix**: `getRevenue` and `getAnalytics` now unwrap `env.data` before returning.
**Verify**: `curl -b $JAR https://goh-mc.vercel.app/api/mc/revenue?period=month | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('summary',{}).get('total_revenue_all_time'))"`

### FIX-004: DashboardV2 pin mapping wrong — residents array not mapped to Pin[]
**Root cause**: API returns `{ data: { residents, providers, activeJobs } }` but DashboardV2 typed response as `{ pins: MapPin[] }`. No pins rendered.
**Fix**: DashboardV2 now maps `raw.residents` and `raw.providers` to Pin[] explicitly.
**Verify**: Map tab shows green dots in Williamsville area on load.

### FIX-005: main overflowY:auto collapses flex map children
**Root cause**: `<main>` with `overflowY: auto` means `height: 100%` on children expands to content height, not viewport. Map grew past 100vh and bottom was chopped.
**Fix**: `overflow: activeTab === 'map' ? 'hidden' : 'auto'` — map tab locks overflow.
**Verify**: Map tab fills viewport with no scroll bar.
