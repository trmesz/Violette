# Violette-gnometheme

My GNOME theme.

| Folder | Contents |
|---|---|
| `theme/Violette` | the theme (windows and desktop), based on Orchis |
| `extensions` | GNOME extensions (dock, top bar, Alt-Tab, tooltips…) |
| `icons` | purple Tela circle and my custom application icons |
| `applications` | launchers that use these icons |
| `terminal` | purple prompt, fastfetch, color palette |
| `fonts` | JetBrainsMono Nerd Font |
| `wallpapers` | the wallpaper (`wallpaper.jpg`) |
| `settings` | GNOME settings applied at installation |
| `config` | default fonts, dock and tooltip settings |

- Install: `./install.sh`, then log out and back in.
- Save and push to GitHub: `./backup.sh`.
- On another computer: `git clone --recurse-submodules https://github.com/trmesz/Violette-gnometheme.git ~/Violette-Theme` then `./install.sh`.
- Undo: `./uninstall.sh`.
- Try the file links without touching GNOME: `DEST=/some/other/folder ./install.sh`.

## Customizing

- Size of the names shown when hovering the dock: `theme/Violette/gnome-shell/gnome-shell.css`,
  `font-size` in the `.dash-label` rule.
- Wallpaper: replace `wallpapers/wallpaper.jpg`.

The files are linked to the desktop: no need to reinstall after editing one,
just log out and back in. Do not move this folder once installed.
The files in `settings` are only read by `install.sh`.
Anything replaced by the installation is kept in `~/.violette-theme-backup`.

The `violette` and `dock-split-pins` extensions each have their own repository: their changes
are committed from their own folder, `backup.sh` does not do it.

Not included: the login screen and the boot screen (system settings).

Orchis and Tela circle are the work of vinceliuice, licensed under GPL-3.0.
