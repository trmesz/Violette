import random
import subprocess
import tempfile
from importlib.machinery import SourceFileLoader
from pathlib import Path
from unittest.mock import patch

import accord

for couleur in ((186, 104, 200), (33, 33, 33), (243, 139, 168), (255, 255, 255)):
    assert all(abs(a - b) <= 1 for a, b in zip(accord.vers_rvb(*accord.vers_oklch(couleur)), couleur))

origine = accord.Ambiance(accord.FOND_ORIGINE)
assert origine.terminal()[0] == accord.PALETTE_ORIGINE.read_text()
assert origine.recolorer('a: #ba68c8;') == 'a: #ba68c8;'

sarcelle = accord.Ambiance(accord.FOND_ORIGINE)
sarcelle.origine, sarcelle.teinte, sarcelle.force, sarcelle.nom = False, 200, 1, 'Essai'
accent = accord.vers_oklch(sarcelle.teinter((186, 104, 200)))
assert abs(accent[2] - 200) < 8 and abs(accent[0] - accord.vers_oklch((186, 104, 200))[0]) < 0.02
assert sarcelle.teinter((244, 67, 54)) == (244, 67, 54)
assert sarcelle.teinter((0, 0, 0)) == (0, 0, 0)
assert sarcelle.teinter((33, 33, 33)) != (33, 33, 33)
assert sarcelle.recolorer('rgba(0, 0, 0, 0.25)') == 'rgba(0, 0, 0, 0.25)'
assert origine.arbre() == 'wisteria' and sarcelle.arbre() == 'cedar'
assert all(accord.Path(cle).stem == reglage['nom'] for cle, reglage in accord.CATALOGUE.items())
assert accord.Ambiance(accord.FONDS / 'official/Écarlate.png').nom == 'Accord-ecarlate'
assert accord.CATALOGUE and all({'famille', 'nom'} <= reglage.keys() for reglage in accord.CATALOGUE.values())
assert all(reglage.get('mode', 'sombre') in accord.SURFACES for reglage in accord.CATALOGUE.values())


def luminance(couleur):
    return sum(poids * accord.lineaire(v / 255)
               for poids, v in zip((0.2126, 0.7152, 0.0722), accord.en_rvb(couleur)))


def contraste(a, b):
    clair, sombre = sorted((luminance(a), luminance(b)), reverse=True)
    return (clair + 0.05) / (sombre + 0.05)


for nom, reglage in accord.CATALOGUE.items():
    ambiance = accord.Ambiance(accord.FONDS / nom)
    fond, texte, accent, rouge, vert, bleu = ambiance.pastilles()
    assert contraste(fond, texte) >= 7, nom
    assert min(contraste(fond, c) for c in (accent, rouge, vert, bleu)) >= 4, nom
    if reglage.get('mode') == 'noir':
        assert fond == '#000000', nom
    if reglage.get('mode') == 'clair':
        assert luminance(fond) > 0.7 > 0.1 > luminance(texte), nom

blanc = accord.Ambiance(accord.FONDS / 'official/Graphite.jpg', 'clair')
assert blanc.recolorer('a {color: white}') == 'a {color: #1F1F1F}'
assert blanc.recolorer('a {background-color: #ba68c8; color: white}').endswith('color: white}')
assert blanc.recolorer('@define-color window_fg_color white;') == '@define-color window_fg_color #1F1F1F;'
assert blanc.recolorer('url("assets/check-white.svg")') == 'url("assets/check-white.svg")'
assert blanc.recolorer('p {background-color: rgba(0, 0, 0, 0.65); text-shadow: 0 1px black}') == \
    'p {background-color: rgba(236, 238, 240, 0.65); text-shadow: none}'
assert luminance(blanc.hexa('#4A354D')) > 0.6
assert blanc.recolorer('p {box-shadow: 0 0 rgba(0, 0, 0, 0.8)}') == 'p {box-shadow: 0 0 rgba(0, 0, 0, 0.8)}'
print('ok')

bonsai = SourceFileLoader('bonsai', str(accord.PACK / 'terminal/bonsai')).load_module()
for fin, nom in accord.ARBRES:
    assert nom in bonsai.ESPECES
for nom in bonsai.ESPECES:
    for largeur, hauteur in ((110, 66), (40, 20), (20, 12), (6, 4)):
        scene = bonsai.Scene(largeur, hauteur, nom, random.Random(1))
        for _ in range(200):
            scene.avancer()
        for (x, y), (_, teinte) in scene.adulte().items():
            assert 0 <= x < largeur and 0 <= y < hauteur and 0 <= teinte < 256
scene = bonsai.Scene(110, 40, 'cherry', random.Random(2))
scene.adulte()
glissades = fremissements = balayages = 0
for _ in range(3000):
    avant = set(scene.au_sol)
    scene.avancer()
    glissades += scene.force > 0 and any((x + scene.sens, y) in scene.au_sol and (x, y) not in scene.au_sol
                                        for x, y in avant)
    fremissements += scene._feuillage().keys() != scene.visibles_feuilles.keys()
    assert len(scene._feuillage()) == len(scene.visibles_feuilles)
    balayages += any(not vitesse for _, _, vitesse, *_ in scene.en_vol)
    assert all(y in (scene.terre - 1, scene.terre, scene.table) for _, y in scene.au_sol)
assert glissades and fremissements and balayages and len(scene.au_sol) > scene.pot_l
print('ok bonsai')


def fausse_commande(commande, **options):
    if commande[-1] == 'casse':
        raise subprocess.CalledProcessError(100, commande)
    if commande[0] == 'apt-get':
        (options['cwd'] / 'paquet.deb').touch()
    else:
        commande[-1].mkdir()
        (commande[-1] / 'image.png').write_bytes(b'image')


with tempfile.TemporaryDirectory() as dossier, \
        patch.object(accord, 'FONDS', Path(dossier)), \
        patch.object(accord, 'CATALOGUE', {'a.png': {'source': 'casse:image.png'}, 'b.png': {'source': 'sain:image.png'}}), \
        patch.object(accord.subprocess, 'run', fausse_commande):
    assert accord.recuperer() == ['a.png']
    assert (Path(dossier) / 'b.png').read_bytes() == b'image'
print('ok fetch')
