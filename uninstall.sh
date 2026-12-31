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

reset_keys() {
  local folder="$1" line
  while IFS= read -r line; do
    case "$line" in
      '[/]') folder="$1" ;;
      '['*']') folder="$1${line:1:-1}/" ;;
      *=*) dconf reset "$folder${line%%=*}" ;;
    esac
  done < "$REPO/settings/$2"
}

if [ "$DEST" = "$HOME" ] && [ -e "$BACKUP/gnome.ini" ]; then
  reset_keys /org/gnome/desktop/interface/ interface.ini
  reset_keys /org/gnome/desktop/background/ background.ini
  reset_keys /org/gnome/shell/extensions/ extensions.ini
  reset_keys /org/gnome/Ptyxis/ ptyxis.ini
  reset_keys /org/gnome/shell/ shell.ini
  dconf load /org/gnome/ < "$BACKUP/gnome.ini"
fi
mv "$BACKUP" "$BACKUP-undone-$(date +%Y%m%d-%H%M%S)"
echo "Uninstalled. Log out, then log back in."
