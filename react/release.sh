#!/bin/bash
# Baut die React-App als Haupt-App für den lernarena.service (base '/', app/react_dist).
cd "$(dirname "$0")"
LERN_BASE=/ LERN_OUT=../app/react_dist ./node_modules/.bin/vite build
