#!/usr/bin/env python3
import colorsys
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from functools import lru_cache
from pathlib import Path

import gi
from PIL import Image

gi.require_version('GdkPixbuf', '2.0')
from gi.repository import GdkPixbuf

PACK = Path(__file__).resolve().parent
MAISON = Path.home()
CONFIG = MAISON / '.config'
FONDS = PACK / 'wallpapers'
FOND_ORIGINE = FONDS / 'Violette.jpg'
CATALOGUE = json.loads((FONDS / 'catalogue.json').read_text())
CACHE = MAISON / '.cache' / 'violette'
THEME_ORIGINE = PACK / 'theme' / 'Violette'
ICONES_ORIGINE = PACK / 'icons' / 'Tela-circle-purple-dark'
ICONES_CLAIRES = PACK / 'icons' / 'Tela-circle-purple'
PALETTE_ORIGINE = PACK / 'terminal' / 'violette.palette'
VERROU_ORIGINE = PACK / 'extensions' / 'violette@trmesz.github.io' / 'stylesheet.css'
DEGRADE_CAVA = ('#7E57A8', '#A05FBF', '#BA68C8', '#D69EE6')

TEINTE_ORIGINE = 320
SURFACES = {'sombre': 0.03, 'noir': 0, 'clair': 0.012}
CLARTES = {
    'noir': ((0, 0), (0.248, 0), (0.292, 0.16), (0.355, 0.22), (0.56, 0.52), (1, 1)),
    'clair': ((0, 0), (0.12, 0.12), (0.2, 0.93), (0.248, 0.94), (0.292, 0.965),
              (0.355, 0.9), (0.45, 0.8), (0.56, 0.62), (0.75, 0.5), (1, 0.24)),
}
CLARTE_MAX_CLAIRE = 0.52
ENCRE_SUR_ACCENT = '#1C1C1C'
FOND_ACCENT = re.compile(r'background(?:-color|-image)?:[^;}]*(?:#BA68C8|rgba?\(\s*186\s*,\s*104\s*,\s*200)', re.I)
BLANC = re.compile(r'(?<![-\w./])white(?![-\w.])')
ENCRE_DEFINIE = re.compile(r'(@define-color (?!accent|destructive|success|warning|error)\w+ )white\b')
NOIR_OPAQUE = re.compile(r'(background(?:-color)?:\s*rgba\()0, 0, 0(?=, (?:0\.[5-9]\d*|1)\))')
OMBRE_DE_TEXTE = re.compile(r'((?:text|icon)-shadow:)[^;}]*')
TAILLE_VIGNETTE = (960, 540)
ACCENTS_GNOME = {'red': 25, 'orange': 55, 'yellow': 90, 'green': 145,
                 'teal': 195, 'blue': 255, 'purple': 310, 'pink': 355}
ARBRES = ((5, 'cherry'), (30, 'maple'), (75, 'pyracantha'), (165, 'pine'),
          (240, 'cedar'), (280, 'juniper'), (335, 'wisteria'), (360, 'cherry'))


def lineaire(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def gamma(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def vers_oklch(rvb):
    r, v, b = (lineaire(x / 255) for x in rvb)
    l, m, s = (x ** (1 / 3) for x in (
        0.4122214708 * r + 0.5363325363 * v + 0.0514459929 * b,
        0.2119034982 * r + 0.6806995451 * v + 0.1073969566 * b,
        0.0883024619 * r + 0.2817188376 * v + 0.6299787005 * b))
    clarte = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return clarte, math.hypot(a, bb), math.degrees(math.atan2(bb, a)) % 360


def vers_rvb(clarte, chroma, teinte):
    while True:
        a = chroma * math.cos(math.radians(teinte))
        b = chroma * math.sin(math.radians(teinte))
        l = (clarte + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m = (clarte - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s = (clarte - 0.0894841775 * a - 1.2914855480 * b) ** 3
        canaux = (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                  -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                  -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
        if chroma < 0.001 or all(-0.001 <= c <= 1.001 for c in canaux):
            return tuple(round(255 * gamma(min(1, max(0, c)))) for c in canaux)
        chroma *= 0.95


def interpoler(points, x):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return points[-1][1]


def relatif(image):
    return image.relative_to(FONDS).as_posix() if image.is_relative_to(FONDS) else ''


class Ambiance:
    def __init__(self, image, mode=None):
        self.image = image
        self.origine = image == FOND_ORIGINE
        reglage = CATALOGUE.get(relatif(image), {})
        self.mode = mode or reglage.get('mode', 'sombre')
        self.eclat = max(0, reglage.get('eclat', 0)) if mode else reglage.get('eclat', 0)
        if self.origine:
            self.nom, self.teinte, self.force = 'Violette', TEINTE_ORIGINE, 1
        else:
            sans_accents = unicodedata.normalize('NFKD', image.stem).encode('ascii', 'ignore').decode()
            slug = re.sub(r'[^a-z0-9]+', '-', sans_accents.lower()).strip('-')
            self.nom = f'Accord-{slug}'
            self.teinte, self.force = ((reglage['teinte'], reglage['force']) if 'teinte' in reglage
                                       else dominante(image))
        self.surface = reglage.get('surface', SURFACES[self.mode] * self.force)

    @lru_cache(maxsize=None)
    def teinter(self, rvb):
        if self.origine:
            return rvb
        clarte, chroma, teinte = vers_oklch(rvb)
        if chroma > 0.04:
            if not 280 <= teinte <= 345:
                return rvb
            teinte = (teinte + self.teinte - TEINTE_ORIGINE) % 360
            if chroma < 0.08 and clarte < 0.45 and self.mode in CLARTES:
                return vers_rvb(interpoler(CLARTES[self.mode], clarte), chroma * self.force, teinte)
            if self.mode == 'clair':
                clarte = min(clarte, CLARTE_MAX_CLAIRE)
            return vers_rvb(clarte + self.eclat, chroma * self.force, teinte)
        nouvelle = interpoler(CLARTES[self.mode], clarte) if self.mode in CLARTES else clarte
        if 0.15 < clarte < 0.56:
            return vers_rvb(nouvelle, self.surface, self.teinte)
        return rvb if abs(nouvelle - clarte) < 0.001 else vers_rvb(nouvelle, chroma, teinte)

    def harmoniser(self, rvb, bleu):
        if self.origine:
            return rvb
        couleur = self.nuancer(rvb, bleu)
        clarte, chroma, teinte = vers_oklch(couleur)
        if self.mode == 'clair' and vers_oklch(rvb)[1] > 0.04:
            return vers_rvb(min(clarte, CLARTE_MAX_CLAIRE), chroma, teinte)
        return couleur

    def nuancer(self, rvb, bleu):
        teintee = self.teinter(rvb)
        clarte, chroma, teinte = vers_oklch(rvb)
        if bleu:
            return vers_rvb(clarte, chroma * self.force, (self.teinte - 30) % 360)
        if teintee != rvb or chroma <= 0.04:
            return teintee
        ecart = (self.teinte - teinte + 180) % 360 - 180
        return vers_rvb(clarte, chroma, (teinte + max(-15, min(15, ecart / 2))) % 360)

    def hexa(self, couleur):
        return '#%02X%02X%02X' % self.teinter(en_rvb(couleur))

    def recolorer(self, texte):
        if self.origine:
            return texte
        if self.mode == 'clair':
            texte = ENCRE_DEFINIE.sub(r'\1#FFFFFF', texte)
            texte = NOIR_OPAQUE.sub(r'\g<1>36, 36, 36', texte)
            texte = OMBRE_DE_TEXTE.sub(r'\1 none', texte)
        if self.mode == 'clair' or self.eclat > 0:
            texte = re.sub(r'\{[^{}]*\}', lambda m: self.encrer(m[0]), texte)
        texte = re.sub(r'#[0-9a-fA-F]{6}\b', lambda m: self.hexa(m[0]), texte)
        return re.sub(
            r'(rgba?\(\s*)(\d+)\s*,\s*(\d+)\s*,\s*(\d+)',
            lambda m: m[1] + ', '.join(map(str, self.teinter((int(m[2]), int(m[3]), int(m[4]))))),
            texte)

    def encrer(self, bloc):
        clair = self.mode == 'clair'
        if FOND_ACCENT.search(bloc):
            return bloc if clair else BLANC.sub(ENCRE_SUR_ACCENT, bloc)
        return BLANC.sub('#FFFFFF', bloc) if clair else bloc

    def theme(self):
        return THEME_ORIGINE if self.origine else MAISON / '.themes' / self.nom

    def icones(self):
        return ICONES_ORIGINE.name if self.origine else self.nom

    def accent_gnome(self):
        if self.origine:
            return 'purple'
        if self.force < 0.5:
            return 'slate'
        return min(ACCENTS_GNOME, key=lambda n: abs((ACCENTS_GNOME[n] - self.teinte + 180) % 360 - 180))

    def arbre(self):
        if self.force < 0.5:
            return 'juniper'
        return next((nom for fin, nom in ARBRES if self.teinte < fin), ARBRES[0][1])

    def terminal(self):
        lignes, couleurs = [], {}
        for ligne in PALETTE_ORIGINE.read_text().splitlines():
            cle, _, valeur = ligne.partition('=')
            if valeur.startswith('#'):
                if self.mode == 'clair' and cle == 'Color0':
                    valeur = '#FFFFFF'
                rvb = self.harmoniser(en_rvb(valeur), cle in ('Color4', 'Color12'))
                couleurs[cle] = '#%02X%02X%02X' % rvb
                ligne = f'{cle}={couleurs[cle]}'
            elif cle == 'Name':
                ligne = f'Name={self.nom}'
            lignes.append(ligne)
        return '\n'.join(lignes) + '\n', couleurs

    def pastilles(self):
        couleurs = self.terminal()[1]
        return [couleurs['Background'], couleurs['Foreground'], self.hexa('#BA68C8'),
                couleurs['Color1'], couleurs['Color2'], couleurs['Color4']]


def en_rvb(couleur):
    return tuple(int(couleur[i:i + 2], 16) for i in (1, 3, 5))


def dominante(image):
    with Image.open(image) as source:
        pixels = source.convert('RGB').resize((96, 96))
    poids = [0.0] * 36
    colores = 0
    for x in range(96):
        for y in range(96):
            clarte, chroma, teinte = vers_oklch(pixels.getpixel((x, y)))
            if chroma > 0.04 and 0.2 < clarte < 0.95:
                colores += 1
                poids[int(teinte // 10) % 36] += chroma * clarte ** 3
    if colores < 96 * 96 * 0.03:
        return 260, 0.25
    case = max(range(36), key=lambda i: poids[i - 1] + poids[i] + poids[(i + 1) % 36])
    return case * 10 + 5, 1


def copier_theme(ambiance):
    cible = ambiance.theme()
    shutil.rmtree(cible, ignore_errors=True)
    for partie in ('gnome-shell', 'gtk-3.0', 'gtk-4.0'):
        for dossier, _, fichiers in os.walk(THEME_ORIGINE / partie, followlinks=True):
            sortie = cible / Path(dossier).relative_to(THEME_ORIGINE)
            sortie.mkdir(parents=True, exist_ok=True)
            for nom in fichiers:
                source = Path(dossier) / nom
                if source.suffix in ('.css', '.svg'):
                    (sortie / nom).write_text(ambiance.recolorer(source.read_text()))
                elif source.suffix == '.png':
                    recolorer_image(ambiance, source, sortie / nom)
                else:
                    shutil.copy(source, sortie / nom)
    index = (THEME_ORIGINE / 'index.theme').read_text()
    (cible / 'index.theme').write_text(index.replace('Violette', ambiance.nom))


def recolorer_image(ambiance, source, sortie):
    with Image.open(source) as ouverte:
        image = ouverte.convert('RGBA')
    image.putdata([(*ambiance.teinter(p[:3]), p[3]) for p in image.get_flattened_data()])
    image.save(sortie)


def copier_icones(ambiance):
    cible = MAISON / '.local/share/icons' / ambiance.nom
    shutil.rmtree(cible, ignore_errors=True)
    cible.mkdir(parents=True)
    base = ICONES_CLAIRES if ambiance.mode == 'clair' else ICONES_ORIGINE
    teintes = Ambiance(ambiance.image, 'sombre')
    for dossier, _, fichiers in os.walk(base, followlinks=True):
        sous_dossier = Path(dossier).relative_to(base)
        if not {'places', 'devices'} & set(sous_dossier.parts):
            continue
        for nom in fichiers:
            source = Path(dossier) / nom
            if source.suffix != '.svg' or not source.exists():
                continue
            texte = source.read_text()
            nouveau = teintes.recolorer(texte)
            if nouveau != texte:
                (cible / sous_dossier).mkdir(parents=True, exist_ok=True)
                (cible / sous_dossier / nom).write_text(nouveau)
    index = (base / 'index.theme').read_text()
    index = re.sub(r'(?m)^Name=.*$', f'Name={ambiance.nom}', index)
    index = re.sub(r'(?m)^Inherits=.*$', f'Inherits={base.name},hicolor,Adwaita', index)
    (cible / 'index.theme').write_text(index)


def identifiant_palette(ambiance):
    return 'violette' if ambiance.origine else ambiance.nom.lower()


def ecrire_palette(ambiance):
    texte, couleurs = ambiance.terminal()
    if not ambiance.origine:
        ecrire(MAISON / f'.local/share/org.gnome.Ptyxis/palettes/{identifiant_palette(ambiance)}.palette', texte)
    return couleurs


def preparer(ambiance):
    if not ambiance.origine:
        ecrire_palette(ambiance)
        copier_theme(ambiance)
        copier_icones(ambiance)


def lancer(*commande):
    return subprocess.run(commande, check=True, capture_output=True, text=True).stdout.strip()


def ecrire(chemin, texte):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(texte)


def appliquer_terminal(ambiance):
    couleurs = ecrire_palette(ambiance)
    profil = lancer('dconf', 'read', '/org/gnome/Ptyxis/default-profile-uuid').strip("'")
    if profil:
        lancer('dconf', 'write', f'/org/gnome/Ptyxis/Profiles/{profil}/palette', f"'{identifiant_palette(ambiance)}'")
    return couleurs


def appliquer_btop(ambiance):
    reglages = CONFIG / 'btop/btop.conf'
    origine = CONFIG / 'btop/themes/violette.theme'
    if not reglages.is_file() or not origine.is_file():
        return
    theme = 'violette'
    if not ambiance.origine:
        theme = 'accord'
        texte = ambiance.recolorer(origine.read_text())
        if ambiance.mode == 'clair':
            texte = re.sub(r'(theme\[selected_fg\]=)"[^"]*"', r'\1"#FFFFFF"', texte)
        ecrire(CONFIG / 'btop/themes/accord.theme', texte)
    reglages.write_text(re.sub(r'(?m)^color_theme *=.*$', f'color_theme = "{theme}"', reglages.read_text()))
    subprocess.run(['pkill', '-USR2', '-x', 'btop'], check=False)


def appliquer_cava(ambiance):
    reglages = CONFIG / 'cava/config'
    if not reglages.is_file():
        return
    texte = reglages.read_text()
    for rang, couleur in enumerate(DEGRADE_CAVA, 1):
        texte = re.sub(rf'(?m)^(gradient_color_{rang} *= *).*$', rf"\g<1>'{ambiance.hexa(couleur)}'", texte)
    reglages.write_text(texte)
    subprocess.run(['pkill', '-USR2', '-x', 'cava'], check=False)


def appliquer_extensions(ambiance, couleurs):
    if ambiance.origine:
        ecrire(CONFIG / 'violette/verrou.css', '')
        ecrire(CONFIG / 'violette/accord.json', json.dumps({'arbre': ambiance.arbre()}))
        return
    sombre = Ambiance(ambiance.image, 'sombre')
    ecrire(CONFIG / 'violette/verrou.css', sombre.recolorer(VERROU_ORIGINE.read_text()))
    ecrire(CONFIG / 'violette/accord.json', json.dumps({
        'arbre': ambiance.arbre(),
        'clair': sombre.hexa('#BA68C8') if ambiance.mode == 'clair' else couleurs['Color13'],
        'palette': [couleurs[f'Color{i}'] for i in (1, 11, 3, 2, 6, 4, 13)],
        'barre': {
            'perf': couleurs['Color4'],
            'reseau': couleurs['Color2'],
            'son': couleurs['Color11'],
            'batterie': ambiance.hexa('#CBA6F7'),
        },
    }))


def lier_gtk4(ambiance):
    dossier = CONFIG / 'gtk-4.0'
    dossier.mkdir(parents=True, exist_ok=True)
    for nom in ('assets', 'gtk.css', 'gtk-dark.css'):
        lien = dossier / nom
        if lien.is_symlink():
            lien.unlink()
        if not lien.exists():
            lien.symlink_to(ambiance.theme() / 'gtk-4.0' / nom)


def appliquer(ambiance):
    if not ambiance.origine and not ambiance.theme().is_dir():
        preparer(ambiance)
    couleurs = appliquer_terminal(ambiance)
    appliquer_btop(ambiance)
    appliquer_cava(ambiance)
    lier_gtk4(ambiance)
    appliquer_extensions(ambiance, couleurs)
    for cle, valeur in (('gtk-theme', ambiance.nom), ('icon-theme', ambiance.icones()),
                        ('accent-color', ambiance.accent_gnome()),
                        ('color-scheme', 'prefer-light' if ambiance.mode == 'clair' else 'prefer-dark')):
        lancer('gsettings', 'set', 'org.gnome.desktop.interface', cle, valeur)
    lancer('dconf', 'write', '/org/gnome/shell/extensions/user-theme/name', f"'{ambiance.nom}'")
    for cle in ('picture-uri', 'picture-uri-dark'):
        lancer('gsettings', 'set', 'org.gnome.desktop.background', cle, ambiance.image.as_uri())


def recuperer():
    manquants = {FONDS / nom: reglage['source'].split(':', 1) for nom, reglage in CATALOGUE.items()
                 if 'source' in reglage and not (FONDS / nom).is_file()}
    with tempfile.TemporaryDirectory() as depot:
        for paquet in sorted({paquet for paquet, _ in manquants.values()}):
            dossier = Path(depot) / paquet
            dossier.mkdir()
            try:
                subprocess.run(['apt-get', 'download', paquet], cwd=dossier, check=True)
                subprocess.run(['dpkg-deb', '-x', next(dossier.glob('*.deb')), dossier / 'racine'], check=True)
            except (subprocess.CalledProcessError, OSError) as erreur:
                print(f'{paquet}: {erreur}', file=sys.stderr)
        for cible, (paquet, chemin) in manquants.items():
            source = Path(depot) / paquet / 'racine' / chemin
            if source.is_file():
                cible.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(source, cible)
    return [cible.name for cible in manquants if not cible.is_file()]


def recadrer(image, sortie):
    largeur, hauteur = TAILLE_VIGNETTE
    _, source_l, source_h = GdkPixbuf.Pixbuf.get_file_info(str(image))
    echelle = max(largeur / source_l, hauteur / source_h)
    pixels = GdkPixbuf.Pixbuf.new_from_file_at_size(
        str(image), math.ceil(source_l * echelle), math.ceil(source_h * echelle))
    pixels = pixels.new_subpixbuf((pixels.get_width() - largeur) // 2,
                                  (pixels.get_height() - hauteur) // 2, largeur, hauteur)
    sortie.parent.mkdir(parents=True, exist_ok=True)
    pixels.savev(str(sortie), 'png', [], [])


def preparer_menu():
    pastilles = {}
    for nom in CATALOGUE:
        image = FONDS / nom
        if not image.is_file():
            continue
        vignette = CACHE / 'vignettes' / f'{image.stem}.png'
        if not vignette.is_file() or vignette.stat().st_mtime < image.stat().st_mtime:
            recadrer(image, vignette)
        pastilles[nom] = Ambiance(image).pastilles()
    ecrire(CACHE / 'pastilles.json', json.dumps(pastilles))


def trouver(argument):
    image = Path(argument).expanduser().absolute()
    if not image.is_file():
        image = FONDS / argument
    if not image.is_file():
        sys.exit(f'Image not found: {argument}')
    dossier = image.parent.resolve()
    if dossier.is_relative_to(FONDS):
        image = dossier / image.name
    return image


def main(arguments):
    if arguments == ['fetch']:
        absents = recuperer()
        preparer_menu()
        if absents:
            sys.exit(f'Missing wallpapers: {", ".join(absents)}')
        return
    actions = {'prepare': [preparer], 'apply': [appliquer]}
    if len(arguments) == 1:
        etapes, image = [preparer, appliquer], arguments[0]
    elif len(arguments) == 2 and arguments[0] in actions:
        etapes, image = actions[arguments[0]], arguments[1]
    else:
        sys.exit('Usage: accord fetch | accord [prepare|apply] <image>')
    ambiance = Ambiance(trouver(image))
    for etape in etapes:
        etape(ambiance)


if __name__ == '__main__':
    main(sys.argv[1:])
