#!/usr/bin/env bash
# Prepare a pinned copy. Everything except the resulting JSON stays in runner temp.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="${1:?staging path required}"
sha=32246ea8310ada4bde42f1a3f18cf175fe2fa1f0
mkdir -p "$work"
if [[ ! -f "$work/core.zip" ]]; then
  curl -fsSL --retry 3 --max-time 150 "https://codeload.github.com/Thysrael/Horizon/zip/$sha" -o "$work/core.zip"
fi
unzip -qt "$work/core.zip" >/dev/null
python3 - "$work/core.zip" "$sha" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    if archive.comment.decode() != sys.argv[2]:
        raise SystemExit('Horizon revision mismatch')
PY
unzip -qo "$work/core.zip" -d "$work"
cd "$work/Horizon-$sha"
cp "$here"/*.py "$here"/*_template.html .
cp -r "$here"/{dev,embedded} profiles/
cp "$here/config.json" data/config.json
uv sync --frozen --python 3.12
