# Violette

Extension GNOME : l'habillage violet d'Ubuntu Dock et de l'Alt-Tab.

| Effet | Fichier |
|---|---|
| Icônes du dock teintées, vraies couleurs au survol, pression au lancement | `iconesViolettes.js` |
| Toutes les icônes du dock à la même taille visuelle | `tailleIcones.js` |
| Nom affiché au survol dans la couleur de l'application | `bulles.js`, `couleur.js` |
| Alt-Tab violet, sauf la fenêtre sélectionnée | `altTab.js` |

GNOME Shell 50 avec Ubuntu Dock. Les autres versions n'ont pas été essayées.

## Installer

```bash
git clone https://github.com/trmesz/Violette \
  ~/.local/share/gnome-shell/extensions/violette@trmesz.github.io
```

Fermer la session, se reconnecter, puis :

```bash
gnome-extensions enable violette@trmesz.github.io
```

## Régler

- Teinte violette : les trois nombres de `teinte.js`.
- Couleur choisie pour une application : la liste `CHOISIES` de `bulles.js`.
- Couleur des bulles à chaque survol : écrire `alternance` dans `~/.config/bulles-couleur`.

Après une modification du code, fermer la session et se reconnecter.
