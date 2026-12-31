# Violette

**Violette is a purple theme for the GNOME desktop.** It restyles windows, the shell, the dock,
Alt-Tab, icons, the terminal and the fonts, and comes with its own GNOME Shell extensions.

Built for GNOME Shell 50 on Ubuntu. Other versions and distributions have not been tested.

## What you get

- A GTK and GNOME Shell theme, based on Orchis.
- Purple Tela circle icons and custom application icons.
- Dock effects: tinted icons with true colors on hover, uniform icon size, press animation on launch.
- Tooltips in the color of each application.
- A purple Alt-Tab switcher.
- Performance, network, volume and device batteries as text in the top bar.
- A purple terminal prompt, color palette and fastfetch summary.
- JetBrainsMono Nerd Font and a wallpaper.

## Install

```bash
git clone --recurse-submodules https://github.com/trmesz/Violette.git ~/Violette
```

```bash
~/Violette/install.sh
```

Then log out and back in. Do not move the folder afterwards: the desktop links to it.

`install.sh` applies the saved GNOME settings, including the list of enabled extensions and the wallpaper.
Anything it replaces is kept in `~/.violette-theme-backup`.

## Uninstall

```bash
~/Violette/uninstall.sh
```

## Repository layout

| Folder | Contents |
|---|---|
| `theme/Violette` | the theme (windows and desktop) |
| `extensions` | GNOME Shell extensions |
| `icons` | Tela circle purple and custom application icons |
| `applications` | launchers that use these icons |
| `terminal` | prompt, fastfetch, color palette |
| `fonts` | JetBrainsMono Nerd Font |
| `wallpapers` | the wallpaper |
| `settings` | GNOME settings applied at installation |
| `config` | default fonts, dock and tooltip settings |

## Customize

The files are linked to the desktop: edit them, then log out and back in.
The files in `settings` are only read by `install.sh`.

| To change | Edit |
|---|---|
| Purple tint of the dock and Alt-Tab | `extensions/violette@trmesz.github.io/tint.js` |
| Tooltip color of an application | `CHOSEN_COLORS` in `extensions/violette@trmesz.github.io/tooltips.js` |
| A new tooltip color on every hover | write `alternance` in `config/bulles-couleur` |
| Size of the names shown when hovering the dock | `font-size` in the `.dash-label` rule of `theme/Violette/gnome-shell/gnome-shell.css` |
| Wallpaper | replace `wallpapers/wallpaper.jpg` |

## Save your changes

`./backup.sh` saves the current settings in the repository and pushes it to GitHub.
The `dock-split-pins` extension has its own repository: commit its changes from its folder.

## Credits

Orchis and Tela circle are the work of vinceliuice, licensed under GPL-3.0.

Not included: the login screen and the boot screen.
