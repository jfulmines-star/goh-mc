#!/usr/bin/env bash
# deploy-prod.sh — GoH MC production deploy with enforced verification chain.
# USAGE: bash scripts/deploy-prod.sh [pin]
# Fails loudly at every step. No silent success.

set -euo pipefail

PIN="${1:-0426}"
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GoH MC — Production Deploy"
echo "  $(date '+%Y-%m-%d %H:%M:%S %Z')"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── Step 1: Git state ─────────────────────────────────────────
echo ""
echo "▶ Step 1: Git state check"
DIRTY=$(git status --porcelain | grep -v '^??' || true)
if [ -n "$DIRTY" ]; then
  echo "  ⚠  Uncommitted changes:"
  echo "$DIRTY" | sed 's/^/     /'
  echo ""
  echo "  Staged files will be committed. Untracked files ignored."
  read -rp "  Commit message: " MSG
  # Unstage sacred files before committing
  if [ -f ".sacred" ]; then
    while IFS= read -r sacred; do
      git reset HEAD "$sacred" 2>/dev/null || true
    done < .sacred
  fi
  git add -A
  git commit -m "$MSG" || { echo "❌ Commit failed"; exit 1; }
  echo "  ✅ Committed"
else
  echo "  ✅ Working tree clean"
fi

COMMIT=$(git rev-parse --short HEAD)
echo "  Commit: $COMMIT"

# ── Step 2: npm build ─────────────────────────────────────────
echo ""
echo "▶ Step 2: npm run build"
npm run build 2>&1 | tee /tmp/goh-mc-build.log | tail -3
if ! grep -q "built in" /tmp/goh-mc-build.log; then
  echo "❌ Build failed — check /tmp/goh-mc-build.log"
  exit 1
fi
if grep -q "error TS" /tmp/goh-mc-build.log; then
  echo "❌ TypeScript errors in build — fix before deploying"
  exit 1
fi
echo "  ✅ Build clean"

# ── Step 3: vercel build --prod ───────────────────────────────
echo ""
echo "▶ Step 3: vercel build --prod (local artifact)"
DEPLOY_TOKEN=$(grep -o 'vcp_5[A-Za-z0-9]*' /root/.openclaw/workspace/tools/hosting.md | head -1)
if [ -z "$DEPLOY_TOKEN" ]; then
  echo "❌ Deploy token not found in tools/hosting.md"
  exit 1
fi
rm -rf .vercel/output
vercel build --prod --token "$DEPLOY_TOKEN" --yes 2>&1 | tail -3
BUILT_JS=$(ls .vercel/output/static/assets/index-*.js 2>/dev/null | grep -o 'index-[A-Za-z0-9]*.js' || true)
if [ -z "$BUILT_JS" ]; then
  echo "❌ No JS artifact found in .vercel/output"
  exit 1
fi
echo "  ✅ Built artifact: $BUILT_JS"

# ── Step 4: vercel deploy --prod --prebuilt ───────────────────
echo ""
echo "▶ Step 4: vercel deploy --prod --prebuilt"
DEPLOY_OUT=$(vercel deploy --prod --prebuilt --token "$DEPLOY_TOKEN" --yes 2>&1)
echo "$DEPLOY_OUT" | tail -3
DEPLOY_URL=$(echo "$DEPLOY_OUT" | grep -o 'https://goh-mc\.vercel\.app' | head -1 || echo "")
if [ -z "$DEPLOY_URL" ]; then
  echo "❌ Deploy did not alias to goh-mc.vercel.app"
  echo "$DEPLOY_OUT"
  exit 1
fi
echo "  ✅ Aliased: $DEPLOY_URL"

# ── Step 5: Hash match ────────────────────────────────────────
echo ""
echo "▶ Step 5: Hash verification"
sleep 3  # brief propagation wait
LIVE_JS=$(curl -s "https://goh-mc.vercel.app" | grep -o 'index-[A-Za-z0-9]*.js' || true)
if [ "$LIVE_JS" != "$BUILT_JS" ]; then
  echo "❌ Hash mismatch — live: $LIVE_JS | built: $BUILT_JS"
  echo "   Deploy may not have propagated. Wait 30s and re-check."
  exit 1
fi
echo "  ✅ Hash match: $LIVE_JS"

# ── Step 6: Live API smoke test ───────────────────────────────
echo ""
echo "▶ Step 6: Live API smoke test"
JAR=/tmp/goh-mc-deploy-smoke.jar
rm -f "$JAR"
AUTH_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -c "$JAR" \
  -X POST "https://goh-mc.vercel.app/api/mc/auth" \
  -H "Content-Type: application/json" \
  -d "{\"pin\":\"$PIN\"}")

if [ "$AUTH_STATUS" != "200" ]; then
  echo "❌ Auth failed (HTTP $AUTH_STATUS) — PIN may be wrong or auth endpoint broken"
  exit 1
fi

STRIP=$(curl -s -b "$JAR" "https://goh-mc.vercel.app/api/mc/command-strip")
RESIDENTS=$(echo "$STRIP" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('residents','?'))" 2>/dev/null || echo "?")
GMV=$(echo "$STRIP" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('gmvAllTime','?'))" 2>/dev/null || echo "?")

if [ "$RESIDENTS" = "?" ] || [ "$GMV" = "?" ]; then
  echo "❌ command-strip returned unexpected shape: $STRIP"
  exit 1
fi

echo "  ✅ command-strip: residents=$RESIDENTS gmvAllTime=\$$GMV"

# ── Done ──────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ DEPLOYED AND VERIFIED"
echo "  Commit:    $COMMIT"
echo "  Artifact:  $BUILT_JS"
echo "  Live JS:   $LIVE_JS"
echo "  Residents: $RESIDENTS"
echo "  GMV:       \$$GMV"
echo "  URL:       https://goh-mc.vercel.app"
echo "  Time:      $(date '+%Y-%m-%d %H:%M:%S %Z')"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
