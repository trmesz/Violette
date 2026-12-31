# Violette

**Violette is a purple theme for the GNOME desktop.** It restyles windows, the shell, the dock,
Alt-Tab, icons, the terminal and the fonts, and comes with its own GNOME Shell extensions.

Built for GNOME Shell 50 on Ubuntu. Other versions and distributions have not been tested.

## What you get

- A GTK and GNOME Shell theme, based on Orchis.
- Purple Tela circle icons.
- 14 ambiances: one wallpaper each, recoloring the whole desktop to match.
- Smooth window animations and a themed lock screen.
- An ASCII bonsai whose species follows the ambiance.
- Dock effects: tinted icons with true colors on hover, uniform icon size, press animation on launch.
- Tooltips in the color of each application.
- A purple Alt-Tab switcher.
- Performance, network, volume and device batteries as text in the top bar, and a GPU Screen Recorder button.
- A purple terminal prompt, color palette and fastfetch summary.
- JetBrainsMono Nerd Font and a wallpaper.

## Ambiances

Press Super+W to pick an ambiance. It recolors the theme, icons, top bar, dock, terminal, fastfetch, btop,
cava and lock screen. From a terminal: `accord official/rose-numbat.png`. The `Violette` ambiance restores
the original colors. Any image added to `wallpapers/` becomes an ambiance.

`wallpapers/catalogue.json` sets each one: family (`famille`), name (`nom`), hue (`teinte`), color strength
(`force`), `mode` (`sombre` dark, `noir` black, `clair` light), window tint (`surface`) and accent
brightness (`eclat`).

The official wallpapers come from the Ubuntu packages named in `source`. They are not stored here:
`install.sh` downloads them with `accord fetch`. Each author keeps their rights, see the `copyright` file of
the package.

`~/.local/libexec/bonsai` shows the tree of the current ambiance. Test the colors with `python3 test_accord.py`.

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
| `icons` | Tela circle purple and a custom Resources icon |
| `applications` | launchers that use these icons |
| `terminal` | prompt, fastfetch, color palette |
| `fonts` | JetBrainsMono Nerd Font |
| `wallpapers` | wallpapers and the ambiance catalogue |
| `accord.py` | matches the desktop colors to a wallpaper |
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

## Sizes look wrong on your screen?

Violette was designed on a 2560×1440 screen at 100% scale. On another screen, adjust what looks off:

| Problem | Fix |
|---|---|
| All text too big or too small | `gsettings set org.gnome.desktop.interface text-scaling-factor 0.9` (`1.0` is the default) |
| Dock icons too big or too small | `gsettings set org.gnome.shell.extensions.dash-to-dock dash-max-icon-size 40` |
| Names on dock hover | `font-size` in the `.dash-label` rule of `theme/Violette/gnome-shell/gnome-shell.css` |
| Alt-Tab title | `font-size` in the `.switcher-popup .switcher-list StLabel` rule of the same file |
| Top bar too crowded | `gnome-extensions disable infos-barre@local` |
| Terminal window too large | `window-size` in `settings/ptyxis.ini`, then run `./install.sh` again |
| Wallpaper cropped (screen not 16:9) | replace `wallpapers/wallpaper.jpg` |

Log out and back in after editing the theme files.

## License and credits

My own code is released under the [GNU GPL v3.0](LICENSE). This project includes modified or
unmodified third-party work, which keeps its own license:

| Component | Author | License | Changes |
|---|---|---|---|
| `theme/Violette`, based on [Orchis](https://github.com/vinceliuice/Orchis-theme) | vinceliuice | GPL-3.0 | modified in December 2026: purple colors, transparency, dock, Alt-Tab, tooltips, fonts |
| `icons/Tela-circle-purple*`, from [Tela circle](https://github.com/vinceliuice/Tela-circle-icon-theme) | vinceliuice | GPL-3.0 | purple variant |
| `icons/custom/resources-violet.svg`, from [Resources](https://github.com/nokyan/resources) | nokyan | GPL-3.0 | recolored in purple |
| [User Themes extension](https://gitlab.gnome.org/GNOME/gnome-shell-extensions) | GNOME contributors | GPL-2.0-or-later | none |
| [dock-split-pins](https://github.com/trmesz/dock-split-pins) | trmesz | GPL-2.0 | separate repository |
| JetBrainsMono Nerd Font | JetBrains, [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts) | [OFL-1.1](fonts/JetBrainsMonoNerd/OFL.txt) | patched by Nerd Fonts |
| Wallpaper "Ask a friend", from the Ubuntu 26.04 wallpapers | osselo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | none |

Ubuntu and other product names and logos are trademarks of their owners.
This project is not affiliated with or endorsed by them.

Not included: the login screen and the boot screen.
