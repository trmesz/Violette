#!/usr/bin/env bash
set -euo pipefail
REPO="$(dirname "$(readlink -f "$0")")"
cd "$REPO"

reclaim() {
  local src="$REPO/$1" target="$HOME/$2"
  if [ -f "$target" ] && [ ! -L "$target" ]; then
    cp "$target" "$src"
    ln -sfn "$src" "$target"
  fi
}
reclaim config/dock-split-pins.json .config/dock-split-pins.json
reclaim config/bulles-couleur       .config/bulles-couleur
reclaim config/fonts.conf           .config/fontconfig/fonts.conf
for f in applications/*.desktop; do reclaim "$f" ".local/share/applications/${f##*/}"; done

for d in "$HOME"/.local/share/gnome-shell/extensions/*; do
  [ -d "$d" ] && [ ! -L "$d" ] || continue
  n="${d##*/}"
  if [ -e "extensions/$n/.git" ]; then echo "Warning: $n has its own repository, skipped."; continue; fi
  rm -rf "${REPO:?}/extensions/${n:?}"
  mv "$d" "extensions/$n"
  ln -s "$REPO/extensions/$n" "$d"
done

uri=$(gsettings get org.gnome.desktop.background picture-uri-dark | tr -d "'")
image=$(python3 -I -c 'import sys, urllib.parse; print(urllib.parse.unquote(sys.argv[1].removeprefix("file://")))' "$uri")
if [ -f "$image" ]; then
  case "$image" in
    "$REPO"/wallpapers/*) name="${image#"$REPO"/wallpapers/}" ;;
    *) name="wallpaper.${image##*.}"; cp "$image" "wallpapers/$name" ;;
  esac
  dconf dump /org/gnome/desktop/background/ |
    sed "s#^\(picture-uri\(-dark\)\?\)=.*#\1='file://@PACK@/wallpapers/$name'#" > settings/background.ini
fi

dconf dump /org/gnome/desktop/interface/ > settings/interface.ini
dconf dump /org/gnome/shell/extensions/  > settings/extensions.ini
dconf dump /org/gnome/Ptyxis/            > settings/ptyxis.ini
{
  echo '[/]'
  for k in enabled-extensions favorite-apps; do
    v=$(dconf read "/org/gnome/shell/$k")
    [ -z "$v" ] || echo "$k=$v"
  done
} > settings/shell.ini

git add -A
if git diff --cached --quiet; then
  echo "Nothing new to save."
else
  git commit -q -m "Backup $(date '+%F %H:%M')"
fi
git push -q --recurse-submodules=check
echo "GitHub is up to date."
