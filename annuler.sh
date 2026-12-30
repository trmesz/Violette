#!/usr/bin/env bash
# Remet tout comme avant le premier installer.sh.
set -euo pipefail
DEST="${DEST:-$HOME}"
AVANT="$DEST/.violette-theme-avant"
[ -d "$AVANT" ] || { echo "Rien à annuler."; exit 0; }

while IFS= read -r f; do
  [ -L "$DEST/$f" ] && rm "$DEST/$f"
  if [ -e "$AVANT/fichiers/$f" ] || [ -L "$AVANT/fichiers/$f" ]; then
    mv "$AVANT/fichiers/$f" "$DEST/$f"
  fi
done < "$AVANT/liens.txt"

[ -e "$AVANT/bashrc" ] && cp "$AVANT/bashrc" "$DEST/.bashrc"
if [ -d "$AVANT/anciens-themes" ]; then mv "$AVANT/anciens-themes"/* "$DEST/.themes/"; fi

if [ "$DEST" = "$HOME" ] && [ -e "$AVANT/gnome.ini" ]; then
  dconf load /org/gnome/ < "$AVANT/gnome.ini"
fi
mv "$AVANT" "$AVANT-annule-$(date +%Y%m%d-%H%M%S)"
echo "Annulé. Ferme la session puis reconnecte-toi."
