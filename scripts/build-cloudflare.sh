#!/usr/bin/env bash
# Cloudflare Workers production builds use the cloudflare-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
export COMMIT_REF="${CF_PAGES_COMMIT_SHA:-$(git rev-parse HEAD)}"
[[ "$COMMIT_REF" =~ ^[a-f0-9]{40}$ ]]
rm -rf site
mkdir -p site && unzip -oq FTB_TRI_Fotos_Oficiais.zip -d site && unzip -oq FTB_TRI_Galeria_Nova_10_fotos.zip -d site && if [ -d overrides ]; then cp -a overrides/. site/; fi && node scripts/raffle.cjs site && node scripts/gallery-install.cjs site && python3 scripts/icons.py site && node scripts/auto-sync.cjs site && node scripts/athlete2027.cjs site && node scripts/public-results.cjs site && node scripts/admin-entry.cjs site && node scripts/device-storage.cjs site && node scripts/personal-login.cjs site && node scripts/draw-management.cjs site && node scripts/admin-view.cjs site && node scripts/separate-portals.cjs site && node --check site/athlete2027.js && node --check site/app.js && node --check site/community.js && test -s site/index.html && test -s site/style.css && node scripts/version.cjs site || exit 1
node scripts/weekly.cjs site
node --check site/weekly/public.mjs
node --check site/weekly/admin.mjs
node --check site/app.js
node --test tests/ranking.test.mjs
# Cloudflare Pages reads static response headers from the published directory.
python3 - <<'PY'
from pathlib import Path
p=Path("site/_headers")
s=p.read_text()
# Keep security headers; require cache revalidation for mutable content.
lines=[line for line in s.splitlines() if not line.strip().lower().startswith("cache-control:")]
lines.extend(["", "/*", "  Cache-Control: no-cache, must-revalidate"])
p.write_text("\n".join(lines)+"\n")
PY
test -s site/versao.json
test -s site/_headers
test -s site/weekly/mascot-loop.webp
if grep -Eq 'id="weekly(Join|Registration)"' site/index.html; then
  echo 'A inscrição semanal não deve aparecer na página pública.' >&2
  exit 1
fi
grep -q 'id="specialJoin"' site/index.html
grep -q 'id="weeklyDraw"' site/admin/index.html
node --check site/app.js
node --check site/athlete2027.js
grep -q 'id="personalLoginForm"' site/admin/index.html
grep -q 'id="personalSetupForm"' site/admin/index.html
grep -q 'function prizeVisibilityFTB' site/app.js
grep -q 'LIBERAR GANHADOR PARA OUTRO SORTEIO' site/app.js
grep -q 'EXCLUIR SORTEIO' site/app.js
python3 - <<'PY'
import os,json
from pathlib import Path
root=Path("site")
assert json.loads((root/"versao.json").read_text())["commit"]==os.environ["COMMIT_REF"]
assert all(p.stat().st_size<=25*1024*1024 for p in root.rglob("*") if p.is_file()), "Arquivo acima de 25 MiB"
assert all((root/"fotos"/f"ftb-nova-{n:02}.webp").is_file() for n in range(1,11))
print("Compilação Cloudflare Pages validada.")
PY
