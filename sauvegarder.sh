#!/usr/bin/env bash
# Enregistre le thème Violette actuel dans ce dossier puis l'envoie sur GitHub.
set -euo pipefail
PACK="$(dirname "$(readlink -f "$0")")"
cd "$PACK"

# Certains programmes remplacent un lien par un vrai fichier : on le reprend ici.
reprendre() {
  local src="$PACK/$1" cible="$HOME/$2"
  if [ -f "$cible" ] && [ ! -L "$cible" ]; then
    cp "$cible" "$src"
    ln -sfn "$src" "$cible"
  fi
}
reprendre config/dock-split-pins.json .config/dock-split-pins.json
reprendre config/bulles-couleur       .config/bulles-couleur
reprendre config/fonts.conf           .config/fontconfig/fonts.conf
for f in applications/*.desktop; do reprendre "$f" ".local/share/applications/${f##*/}"; done

# Extensions installées ou mises à jour depuis la dernière sauvegarde
for d in "$HOME"/.local/share/gnome-shell/extensions/*; do
  [ -d "$d" ] && [ ! -L "$d" ] || continue
  n="${d##*/}"
  if [ -e "extensions/$n/.git" ]; then echo "Attention : $n a son propre dépôt, non repris."; continue; fi
  rm -rf "extensions/$n"
  mv "$d" "extensions/$n"
  ln -s "$PACK/extensions/$n" "$d"
done

# Fond d'écran : on garde une copie de l'image actuelle
uri=$(gsettings get org.gnome.desktop.background picture-uri-dark | tr -d "'")
image=$(python3 -I -c 'import sys, urllib.parse; print(urllib.parse.unquote(sys.argv[1].removeprefix("file://")))' "$uri")
if [ -f "$image" ]; then
  case "$image" in
    "$PACK"/fonds/*) nom="${image##*/}" ;;
    *) nom="fond.${image##*.}"; cp "$image" "fonds/$nom" ;;
  esac
  dconf dump /org/gnome/desktop/background/ |
    sed "s#^\(picture-uri\(-dark\)\?\)=.*#\1='file://@PACK@/fonds/$nom'#" > reglages/fond.ini
fi

dconf dump /org/gnome/desktop/interface/ > reglages/interface.ini
dconf dump /org/gnome/shell/extensions/  > reglages/extensions.ini
dconf dump /org/gnome/Ptyxis/            > reglages/ptyxis.ini
{
  echo '[/]'
  for k in enabled-extensions favorite-apps; do
    v=$(dconf read "/org/gnome/shell/$k")
    [ -z "$v" ] || echo "$k=$v"
  done
} > reglages/shell.ini

git add -A
if git diff --cached --quiet; then
  echo "Rien de nouveau à enregistrer."
else
  git commit -q -m "Sauvegarde du $(date '+%F %H:%M')"
fi
git push -q --recurse-submodules=check
echo "GitHub est à jour."
