#!/bin/bash
# Testbuild (Port 8772, vite preview):   bash build.sh
# Produktionsbuild (unter /react/ im lernarena.service): bash release.sh
cd "$(dirname "$0")"
./node_modules/.bin/vite build "$@"
