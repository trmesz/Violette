# Violette

**Violette is a set of themes for the GNOME desktop**: the original purple theme, 13 color variations **and a generator that
recolors it from another wallpaper.** It restyles windows, the shell, the dock,
Alt-Tab, icons, the terminal and the fonts, and comes with its own GNOME Shell extensions.

Built for GNOME Shell 50 on Ubuntu. Other versions and distributions have not been tested.

## What you get

- A GTK and GNOME Shell theme, based on Orchis.
- Purple Tela circle icons.
- 14 ambiances: one wallpaper each, recoloring the whole desktop to match. The wallpapers come from the official
  Ubuntu, Ubuntu Studio, Xubuntu and KDE Plasma collections ([authors and sources](#wallpapers)).
- Smooth window, menu and theme change animations, and a themed lock screen.
- An ASCII bonsai whose species follows the ambiance. Gusts of wind sweep away the fallen leaves
  that pile up on the soil.
- Dock effects: tinted icons with true colors on hover, uniform icon size, press animation on launch.
- Tooltips in the color of each application.
- A top bar split in three islands, matching the dock and menus.
- The blurred wallpaper behind the overview.
- A purple Alt-Tab switcher.
- Performance, network, volume and device batteries as text in the top bar, and a recording button if
  GPU Screen Recorder is installed.
- A purple terminal prompt with command duration, background jobs and Python environment, a color palette,
  a fastfetch summary with usage bars, and more comfortable completion.
- JetBrainsMono Nerd Font and a wallpaper.

## Requirements

- Ubuntu with GNOME Shell 50 and Ubuntu Dock.
- `git` to download this repository (`sudo apt install git`, not included in a new Ubuntu).
- `python3-gi` and `python3-pil` for the theme generator, included in Ubuntu.
- Optional terminal tools:
  - Ptyxis: the terminal that gets the font, transparency and color palette.
  - fastfetch: the system summary shown when a terminal opens.
  - btop: system monitor, recolored by ambiances if you have a theme in `~/.config/btop/themes/violette.theme`
    (not included).
  - cava: audio visualizer, recolored by ambiances if `~/.config/cava/config` has `gradient_color_1` to
    `gradient_color_4` lines.
- Optional: [GPU Screen Recorder](https://flathub.org/apps/com.dec05eba.gpu_screen_recorder) from Flathub, for the
  recording button. After installing it, log out and back in.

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

Your pinned dock applications do not change. `settings/shell.ini` also contains mine, for reference only.

It also downloads the official wallpapers: about 390 MB of Ubuntu packages, of which 35 MB of images are kept.
If a package cannot be downloaded, the other wallpapers are still installed. Run `accord fetch` to try again.

## Uninstall

```bash
~/Violette/uninstall.sh
```

Then log out and back in. The GNOME settings that Violette changed go back to their values from before the
installation, or to the Ubuntu defaults.

Generated `Accord-*` themes and icons stay in `~/.themes` and `~/.local/share/icons`: delete them by hand.

## Themes

Violette calls a theme an *ambiance*: one wallpaper and the colors that go with it.

| Name | Family | Mode | Image in `wallpapers/` |
|---|---|---|---|
| Onyx | Black | black | `official/Onyx.webp` |
| Prisme | Black | black | `official/Prisme.png` |
| Numbat | Pink | dark | `official/Numbat.png` |
| Écarlate | Red | dark | `official/Écarlate.png` |
| Miel | Orange | dark | `official/Miel.jpg` |
| Crépuscule | Orange | black | `official/Crépuscule.jpg` |
| Ratons | Orange | dark | `official/Ratons.png` |
| Forêt | Green | dark | `official/Forêt.png` |
| Aurore | Green | black | `official/Aurore.webp` |
| Brume | Blue | dark | `official/Brume.jpg` |
| Lavande | Purple | dark | `official/Lavande.jpg` |
| Violette | Purple | dark | `Violette.jpg` |
| Comète | Purple | dark | `official/Comète.png` |
| Graphite | Grey | black | `official/Graphite.jpg` |

**Pick one with Super+W.** Move with the mouse or the arrow keys, preview on the right, click or press Enter
to apply, Escape to close.

**Or from a terminal** (`~/.local/bin` must be in your `PATH`):

| Command | Effect |
|---|---|
| `accord official/Numbat.png` | apply an ambiance |
| `accord Violette.jpg` | go back to the original Violette |
| `accord ~/Pictures/photo.jpg` | make a theme from any image and apply it |
| `accord prepare <image>` | generate the theme without applying it |
| `accord apply <image>` | apply, generating only if the theme does not exist yet |
| `accord fetch` | download missing official wallpapers and build the menu previews |

An ambiance changes the windows, shell, folder and device icons, accent color, wallpaper, top bar, dock,
lock screen, terminal palette, fastfetch and bonsai. cava follows if `~/.config/cava/config` has
`gradient_color_1` to `gradient_color_4` lines. btop follows if you have a theme in
`~/.config/btop/themes/violette.theme` (not included). libadwaita applications that are already open take the
new colors at their next launch.

## Theme generator

`accord.py`, installed as `accord`, builds a theme from `theme/Violette`: it replaces the purple with the
dominant hue of the image and keeps warning and error colors. The result goes to `~/.themes/Accord-<image>`
and `~/.local/share/icons/Accord-<image>`.

**Add your own:** copy an image into `wallpapers/` and run `accord fetch`. It appears under "My wallpapers"
in the Super+W menu.

**Tune it:** add an entry to `wallpapers/catalogue.json`. The keys are in French:

| Key | Meaning |
|---|---|
| `famille` | group in the menu |
| `nom` | displayed name |
| `teinte` | hue, 0 to 360 (needs `force` too) |
| `force` | color strength, `0` is grey, `1` is normal |
| `mode` | `sombre` (dark, default), `noir` (black) or `clair` (light) |
| `surface` | how much the window backgrounds are tinted |
| `eclat` | accent brightness |
| `source` | `ubuntu-package:path` to download the image from |

After changing an entry, pick the ambiance again: the theme is rebuilt each time.
Check readability with `python3 test_accord.py`.

The official wallpapers are not stored in this repository: `accord fetch` downloads them from the Ubuntu
packages named in `source` (some are in `universe`). Authors and licenses are listed [below](#wallpapers).

## Everyday use

| Feature | How |
|---|---|
| Choose an ambiance | Super+W |
| Reorder the dock | drag any icon, on either side of the separator, Trash included |
| See an app's true icon colors | hover it in the dock |
| Open Resources | click the CPU and RAM text in the top bar |
| Open Solaar | click the device batteries (Logitech devices only) |
| Record the screen (needs GPU Screen Recorder) | red dot or recorder icon in the top bar: start, pause, stop, videos folder, settings |
| Bonsai | `~/.local/libexec/bonsai`, `q` quits |
| A chosen tree | `~/.local/libexec/bonsai maple` (`wisteria`, `cherry`, `maple`, `pyracantha`, `pine`, `cedar`, `juniper`) |
| A still bonsai | `~/.local/libexec/bonsai --image` |

Window animations, the themed lock screen, Alt-Tab, the prompt and fastfetch need no action.

## Repository layout

| Folder | Contents |
|---|---|
| `theme/Violette` | the theme (windows and desktop) |
| `extensions` | GNOME Shell extensions |
| `icons` | Tela circle purple and a custom Resources icon |
| `applications` | launchers that use these icons |
| `terminal` | prompt, fastfetch, color palette, readline settings |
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
| Animation speed | the constants at the top of `extensions/violette@trmesz.github.io/animations.js` |
| Lock screen blur and brightness | `FLOU` and `LUMINOSITE` in `extensions/violette@trmesz.github.io/lockScreen.js` |
| Wallpaper | replace `wallpapers/Violette.jpg` |

## Save your changes

`./backup.sh` saves the current settings, commits and pushes them to your remote. Point it to your own
fork first, and remember that a public fork publishes those settings.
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
| Wallpaper cropped (screen not 16:9) | replace `wallpapers/Violette.jpg` |

Log out and back in after editing the theme files.

## License and credits

My own code is released under the [GNU GPL v3.0](LICENSE). This project includes modified or
unmodified third-party work, which keeps its own license:

| Component | Author | License | Changes |
|---|---|---|---|
| `theme/Violette`, based on [Orchis](https://github.com/vinceliuice/Orchis-theme) | vinceliuice | GPL-3.0 | modified in December 2026: purple colors, transparency, dock, Alt-Tab, tooltips, fonts |
| `icons/Tela-circle-purple*`, from [Tela circle](https://github.com/vinceliuice/Tela-circle-icon-theme) | vinceliuice | GPL-3.0 | purple variant |
| `icons/custom/resources-violet.svg`, from [Resources](https://github.com/nokyan/resources) | nokyan | GPL-3.0 | recolored in purple |
| [User Themes extension](https://gitlab.gnome.org/GNOME/gnome-shell-extensions) | GNOME contributors | GPL-2.0-or-later | modified in December 2026: the settings signal is disconnected on disable |
| [dock-split-pins](https://github.com/trmesz/dock-split-pins) | trmesz | GPL-2.0 | separate repository |
| JetBrainsMono Nerd Font | JetBrains, [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts) | [OFL-1.1](fonts/JetBrainsMonoNerd/OFL.txt) | patched by Nerd Fonts |

Ubuntu and other product names and logos are trademarks of their owners.
This project is not affiliated with or endorsed by them.

Not included: the login screen and the boot screen.

### Wallpapers

I did not make any of these wallpapers. They are official wallpapers of Ubuntu, Ubuntu Studio, Xubuntu and KDE
Plasma, used unmodified. Only the ambiance names are mine. Each author keeps their rights.

| Ambiance | Original wallpaper | Author | From | License |
|---|---|---|---|---|
| Onyx | Snowy Ubuntu (dark) | Vladimir Moskalenko | Ubuntu 26.04 | CC BY-SA 4.0 |
| Prisme | Rainbow lightbulb | Daniel Micallef | Ubuntu 24.04 | CC BY-SA 4.0 |
| Numbat | Little numbat boy | azskalt | Ubuntu 24.04 | CC BY-SA 4.0 |
| Écarlate | Scarlet Tree (light) | axo1otl | KDE Plasma | CC BY-SA 4.0 |
| Miel | Honeywave | Ken Vermette | KDE Plasma | CC BY-SA 4.0 |
| Crépuscule | Brauneck Sunrise | Uday Nakade | Ubuntu Studio 24.04 | CC BY-SA 4.0 |
| Ratons | Twin brothers | rubenslp | Ubuntu 26.04 | CC BY-SA 4.0 |
| Forêt | Journey home | Juliette Taka | Xubuntu 22.04 | CC BY 4.0 |
| Aurore | Northan lights | Hajime Mizuno | Ubuntu 24.04 | CC BY-SA 4.0 |
| Brume | Darkest Hour | Risto Saukonpää | KDE Plasma | LGPL-3.0 |
| Lavande | summer 1am | Risto Saukonpää | KDE Plasma | LGPL-3.0 |
| Violette | Ask a friend | osselo | Ubuntu 26.04 | CC BY-SA 4.0 |
| Comète | Scarlet Tree (dark) | axo1otl | KDE Plasma | CC BY-SA 4.0 |
| Graphite | Grey | Sigi Sagi | KDE Plasma | LGPL-3.0 |

Sources: [Ubuntu](https://launchpad.net/ubuntu-wallpapers), [Ubuntu Studio](https://launchpad.net/ubuntustudio-look),
[Xubuntu](https://github.com/Xubuntu/xubuntu-community-artwork) and
[KDE Plasma](https://invent.kde.org/plasma/plasma-workspace-wallpapers). Licenses:
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
[LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.html).
