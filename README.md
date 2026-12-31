# Violette

GNOME extension: a purple skin for Ubuntu Dock and Alt-Tab.

| Effect | File |
|---|---|
| Tinted dock icons, true colors on hover, press animation on launch | `purpleIcons.js` |
| All dock icons at the same visual size | `iconSizing.js` |
| Name shown on hover in the application's color | `tooltips.js`, `color.js` |
| Purple Alt-Tab, except the selected window | `altTab.js` |

GNOME Shell 50 with Ubuntu Dock. Other versions have not been tested.

## Install

```bash
git clone https://github.com/trmesz/Violette \
  ~/.local/share/gnome-shell/extensions/violette@trmesz.github.io
```

Log out, log back in, then:

```bash
gnome-extensions enable violette@trmesz.github.io
```

## Settings

- Purple tint: the three numbers in `tint.js`.
- Color chosen for an application: the `CHOSEN_COLORS` list in `tooltips.js`.
- A new tooltip color on every hover: write `alternance` to `~/.config/bulles-couleur`.

After changing the code, log out and back in.
