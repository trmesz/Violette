#!/usr/bin/env bash
set -euo pipefail
REPO="$(dirname "$(readlink -f "$0")")"
DEST="${DEST:-$HOME}"
BACKUP="$DEST/.violette-theme-backup"
. "$REPO/migrate-backup.sh"
[ -d "$BACKUP" ] || { echo "Nothing to undo."; exit 0; }

while IFS= read -r f; do
  if [ -L "${DEST:?}/${f:?}" ]; then unlink "${DEST:?}/${f:?}"; fi
  if [ -e "$BACKUP/files/$f" ] || [ -L "$BACKUP/files/$f" ]; then
    mv "$BACKUP/files/$f" "$DEST/$f"
  fi
done < "$BACKUP/links.txt"

[ -e "$BACKUP/bashrc" ] && cp "$BACKUP/bashrc" "$DEST/.bashrc"
if [ -d "$BACKUP/old-themes" ]; then mv "$BACKUP/old-themes"/* "$DEST/.themes/"; fi

if [ "$DEST" = "$HOME" ] && [ -e "$BACKUP/gnome.ini" ]; then
  dconf load /org/gnome/ < "$BACKUP/gnome.ini"
fi
mv "$BACKUP" "$BACKUP-undone-$(date +%Y%m%d-%H%M%S)"
echo "Uninstalled. Log out, then log back in."
