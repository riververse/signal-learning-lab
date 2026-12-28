#!/usr/bin/env bash
set -euo pipefail
site="https://riververse.github.io/signal-learning-lab/start/radar/"
issue=$(basename "$(find start/radar -name '????-??-??.html' | sort | tail -1)" .html)
[[ "$issue" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]
check() {
  curl -fsS --max-time 12 "${site}?build=$GITHUB_RUN_ID-$1" -o "$RUNNER_TEMP/online.html" &&
    grep -qF "name=\"river-issue\" content=\"$issue\"" "$RUNNER_TEMP/online.html"
}
if ! check before; then
  # A push with GITHUB_TOKEN alone doesn't rebuild branch-based GitHub Pages.
  gh api --method POST "repos/$GITHUB_REPOSITORY/pages/builds" --silent ||
    echo '::warning::Pages rebuild request failed. Checking whether a deployment is already running.'
  for i in {1..25}; do
    sleep 12
    if check "$i"; then break; fi
    if [[ "$i" == 25 ]]; then echo '::error::Edition not visible on Pages'; exit 1; fi
  done
fi
echo "[Engineering digest · $issue](${site}$issue.html)" >> "$GITHUB_STEP_SUMMARY"
