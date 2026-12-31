OLD_BACKUP="$DEST/.violette-theme-avant"
if [ -d "$OLD_BACKUP" ] && [ ! -e "$BACKUP" ]; then
  mv "$OLD_BACKUP" "$BACKUP"
  for pair in fichiers:files liens.txt:links.txt anciens-themes:old-themes; do
    [ ! -e "$BACKUP/${pair%:*}" ] || mv "$BACKUP/${pair%:*}" "$BACKUP/${pair#*:}"
  done
fi
