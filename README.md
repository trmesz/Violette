# Violette : mon thème GNOME

| Dossier | Contenu |
|---|---|
| `theme/Violette` | le thème (fenêtres et bureau), basé sur Orchis |
| `extensions` | les extensions GNOME (dock, barre, alt-tab, bulles…) |
| `icones` | Tela circle violet et mes icônes d'applications |
| `applications` | les lanceurs qui utilisent ces icônes |
| `terminal` | invite violette, fastfetch, palette de couleurs |
| `polices` | JetBrainsMono Nerd Font |
| `fonds` | le fond d'écran (`fond.jpg`) |
| `reglages` | les réglages GNOME appliqués à l'installation |
| `config` | polices par défaut, réglages du dock et des bulles |

- Installer : `./installer.sh`, puis fermer la session et se reconnecter.
- Sauvegarder et envoyer sur GitHub : `./sauvegarder.sh`.
- Sur un autre PC : `git clone --recurse-submodules https://github.com/trmesz/violette-theme-gnome.git ~/Violette-Theme` puis `./installer.sh`.
- Revenir en arrière : `./annuler.sh`.

## Modifier

- Taille des noms au survol du dock : `theme/Violette/gnome-shell/gnome-shell.css`,
  bloc `bulles-sans-fond`, ligne `font-size`.
- Fond d'écran : remplacer `fonds/fond.jpg`.

Les fichiers sont liés au bureau : pas besoin de réinstaller après une modification,
il suffit de se reconnecter. Ne pas déplacer ce dossier une fois installé.
Les fichiers de `reglages` ne sont relus que par `installer.sh`.

Les extensions `violette` et `dock-split-pins` ont chacune leur dépôt : leurs modifications
s'enregistrent depuis leur dossier, `sauvegarder.sh` ne le fait pas.

Non inclus : l'écran de connexion et l'écran de démarrage (réglages système).

Orchis et Tela circle sont les œuvres de vinceliuice, sous licence GPL-3.0.
