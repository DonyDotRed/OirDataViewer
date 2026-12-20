#!/bin/bash
cd "$(dirname "$0")" || exit
if command -v python3 >/dev/null; then
    python3 run_local.py || open index.html
else
    open index.html
fi
