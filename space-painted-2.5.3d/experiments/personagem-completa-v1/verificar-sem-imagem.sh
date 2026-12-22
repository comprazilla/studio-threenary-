#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
HTML="$DIR/PersonagemCompleta.html"
TMP="$(mktemp)"
cp "$HTML" "$TMP"
node "$DIR/gravar.mjs" >/dev/null
cmp -s "$TMP" "$HTML" && echo "Personagem Completa V1 100% sem imagens idêntica ao HTML entregue (byte a byte)"
rm -f "$TMP"
