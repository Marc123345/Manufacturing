#!/usr/bin/env bash
# Regenerates every 3D asset from the Blender scripts (headless). Pass "render" to also write preview PNGs.
set -euo pipefail
B="${BLENDER:-$HOME/Applications/Blender.app/Contents/MacOS/Blender}"
cd "$(dirname "$0")/.."
for s in generate_impeller generate_robot generate_machine generate_facility; do
  echo "== $s"; "$B" -b -P "blender/$s.py" -- blender/out ${1:-} 2>&1 | grep -E "done|Error|Traceback" || true
done
