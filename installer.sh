#!/usr/bin/env bash
# Met en place Violette, mon thème GNOME. Le bureau pointe vers ce dossier (liens) :
# modifier un fichier ici modifie directement le bureau.
# Tout ce qui est remplacé est gardé dans ~/.violette-theme-avant (pour annuler.sh).
# DEST=/un/autre/dossier ./installer.sh : essai sur les fichiers, sans toucher à GNOME.
set -euo pipefail
PACK="$(dirname "$(readlink -f "$0")")"
DEST="${DEST:-$HOME}"
AVANT="$DEST/.violette-theme-avant"
mkdir -p "$AVANT/fichiers"

# lier <fichier du pack> <chemin relatif au dossier personnel>
lier() {
  local src="$PACK/$1" cible="$DEST/$2" garde="$AVANT/fichiers/$2"
  [ "$(readlink "$cible" 2>/dev/null || true)" = "$src" ] && return 0
  mkdir -p "$(dirname "$cible")"
  if [ -e "$cible" ] || [ -L "$cible" ]; then
    if [ -e "$garde" ] || [ -L "$garde" ]; then
      rm -rf "$cible"            # l'original est déjà sauvegardé
    else
      mkdir -p "$(dirname "$garde")"
      mv "$cible" "$garde"
    fi
  fi
  ln -s "$src" "$cible"
  grep -qxF "$2" "$AVANT/liens.txt" 2>/dev/null || echo "$2" >> "$AVANT/liens.txt"
}

lier theme/Violette .themes/Violette
for f in assets gtk.css gtk-dark.css; do lier "theme/Violette/gtk-4.0/$f" ".config/gtk-4.0/$f"; done
for e in "$PACK"/extensions/*/; do
  n="$(basename "$e")"; lier "extensions/$n" ".local/share/gnome-shell/extensions/$n"
done
for t in Tela-circle-purple Tela-circle-purple-dark; do lier "icones/$t" ".local/share/icons/$t"; done
lier icones/perso/cs2-officiel.png      .local/share/icons/cs2-officiel.png
lier icones/perso/obsidian-prisme.svg   .local/share/icons/obsidian-prisme.svg
lier icones/perso/resources-violet.svg  .local/share/icons/perso/resources-violet.svg
while IFS= read -r f; do
  lier "icones/$f" ".local/share/icons/$f"
done < <(cd "$PACK/icones" && find hicolor -type f)
for f in "$PACK"/applications/*.desktop; do
  n="$(basename "$f")"; lier "applications/$n" ".local/share/applications/$n"
done
lier terminal/fastfetch              .config/fastfetch
lier terminal/violette.palette  .local/share/org.gnome.Ptyxis/palettes/violette.palette
lier polices/JetBrainsMonoNerd       .local/share/fonts/JetBrainsMonoNerd
lier config/fonts.conf               .config/fontconfig/fonts.conf
lier config/bulles-couleur           .config/bulles-couleur
lier config/dock-split-pins.json     .config/dock-split-pins.json

# Terminal : .bashrc charge terminal/terminal.bash au lieu de contenir le bloc
rc="$DEST/.bashrc"
if [ -f "$rc" ] && ! grep -q '# >>> violette-theme' "$rc"; then
  [ -e "$AVANT/bashrc" ] || cp "$rc" "$AVANT/bashrc"
  sed -i '/^# --- prompt violet/,/^fastfetch$/d' "$rc"
  printf '# >>> violette-theme\n[ -r "%s" ] && . "%s"\n# <<< violette-theme\n' \
    "$PACK/terminal/terminal.bash" "$PACK/terminal/terminal.bash" >> "$rc"
fi

if [ "$DEST" != "$HOME" ]; then
  echo "Essai terminé dans $DEST (réglages GNOME ignorés)."
  exit 0
fi

fc-cache -f >/dev/null
[ -e "$AVANT/gnome.ini" ] || dconf dump /org/gnome/ > "$AVANT/gnome.ini"
dconf load /org/gnome/desktop/interface/  < "$PACK/reglages/interface.ini"
sed "s#@PACK@#$PACK#" "$PACK/reglages/fond.ini" | dconf load /org/gnome/desktop/background/
dconf load /org/gnome/shell/extensions/   < "$PACK/reglages/extensions.ini"
dconf load /org/gnome/Ptyxis/             < "$PACK/reglages/ptyxis.ini"
dconf load /org/gnome/shell/              < "$PACK/reglages/shell.ini"
echo "Installé. Ferme la session puis reconnecte-toi."
