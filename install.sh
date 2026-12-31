#!/usr/bin/env bash
set -euo pipefail
REPO="$(dirname "$(readlink -f "$0")")"
DEST="${DEST:-$HOME}"
BACKUP="$DEST/.violette-theme-backup"
. "$REPO/migrate-backup.sh"
mkdir -p "$BACKUP/files"

link() {
  local src="$REPO/$1" target="$DEST/$2" saved="$BACKUP/files/$2"
  [ "$(readlink "$target" 2>/dev/null || true)" = "$src" ] && return 0
  mkdir -p "$(dirname "$target")"
  case "$(readlink "$target" 2>/dev/null || true)" in
    "$REPO"/*) unlink "$target" ;;
  esac
  if [ -e "$target" ] || [ -L "$target" ]; then
    if [ -e "$saved" ] || [ -L "$saved" ]; then
      rm -rf "${DEST:?}/${2:?}"
    else
      mkdir -p "$(dirname "$saved")"
      mv "$target" "$saved"
    fi
  fi
  ln -s "$src" "$target"
  grep -qxF "$2" "$BACKUP/links.txt" 2>/dev/null || echo "$2" >> "$BACKUP/links.txt"
}

link theme/Violette .themes/Violette
for f in assets gtk.css gtk-dark.css; do link "theme/Violette/gtk-4.0/$f" ".config/gtk-4.0/$f"; done
for e in "$REPO"/extensions/*/; do
  n="$(basename "$e")"; link "extensions/$n" ".local/share/gnome-shell/extensions/$n"
done
for t in Tela-circle-purple Tela-circle-purple-dark; do link "icons/$t" ".local/share/icons/$t"; done
link icons/custom/cs2-official.png     .local/share/icons/cs2-official.png
link icons/custom/obsidian-prism.svg   .local/share/icons/obsidian-prism.svg
link icons/custom/resources-violet.svg .local/share/icons/perso/resources-violet.svg
while IFS= read -r f; do
  link "icons/$f" ".local/share/icons/$f"
done < <(cd "$REPO/icons" && find hicolor -type f)
for f in "$REPO"/applications/*.desktop; do
  n="$(basename "$f")"; link "applications/$n" ".local/share/applications/$n"
done
link terminal/fastfetch           .config/fastfetch
link terminal/violette.palette    .local/share/org.gnome.Ptyxis/palettes/violette.palette
link fonts/JetBrainsMonoNerd      .local/share/fonts/JetBrainsMonoNerd
link config/fonts.conf            .config/fontconfig/fonts.conf
link config/bulles-couleur        .config/bulles-couleur
link config/dock-split-pins.json  .config/dock-split-pins.json

rc="$DEST/.bashrc"
if [ -f "$rc" ] && ! grep -q '# >>> violette-theme' "$rc"; then
  [ -e "$BACKUP/bashrc" ] || cp "$rc" "$BACKUP/bashrc"
  sed -i '/^# --- prompt violet/,/^fastfetch$/d' "$rc"
  printf '# >>> violette-theme\n[ -r "%s" ] && . "%s"\n# <<< violette-theme\n' \
    "$REPO/terminal/terminal.bash" "$REPO/terminal/terminal.bash" >> "$rc"
fi

if [ "$DEST" != "$HOME" ]; then
  echo "Dry run finished in $DEST (GNOME settings skipped)."
  exit 0
fi

fc-cache -f >/dev/null
[ -e "$BACKUP/gnome.ini" ] || dconf dump /org/gnome/ > "$BACKUP/gnome.ini"
dconf load /org/gnome/desktop/interface/  < "$REPO/settings/interface.ini"
sed "s#@PACK@#$REPO#" "$REPO/settings/background.ini" | dconf load /org/gnome/desktop/background/
dconf load /org/gnome/shell/extensions/   < "$REPO/settings/extensions.ini"
dconf load /org/gnome/Ptyxis/             < "$REPO/settings/ptyxis.ini"
dconf load /org/gnome/shell/              < "$REPO/settings/shell.ini"
echo "Installed. Log out, then log back in."
