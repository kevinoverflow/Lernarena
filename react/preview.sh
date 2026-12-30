#!/bin/bash
cd "$(dirname "$0")"
exec ./node_modules/.bin/vite preview --port "${PORT:-8772}" --host 0.0.0.0 --strictPort
