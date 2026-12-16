#!/usr/bin/env bash
# Rebuilds the Blender stadium model and copies it into the site.
#
#   tools/blender/build.sh [--quick]
#
# Needs: Python 3.13 with the Blender module (pip install bpy numpy pillow) as $PYTHON
# (default: python3), and Node.js for glTF-Transform (fetched with npx).
# --quick bakes shading at quarter resolution for fast checks.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
py="${PYTHON:-python3}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

"$py" "$here/textures.py" "$work/tex"
"$py" "$here/build_stadium.py" "$root/stadium.json" "$work/tex" "$work/out" "$@"

# Merge duplicate vertices and Draco-compress the geometry (textures stay JPEG).
npx --yes @gltf-transform/cli@4 weld "$work/out/stadium_env.glb" "$work/welded.glb"
npx --yes @gltf-transform/cli@4 draco "$work/welded.glb" "$root/stadium_env.glb"
cp "$work/out/seat_ao.bin" "$root/seat_ao.bin"
cp "$work/tex/facade_lit.jpg" "$work/tex/exterior_lit.jpg" "$root/"
ls -la "$root/stadium_env.glb" "$root/seat_ao.bin" "$root/facade_lit.jpg" "$root/exterior_lit.jpg"
