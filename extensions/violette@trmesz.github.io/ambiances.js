import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {ModalDialog} from 'resource:///org/gnome/shell/ui/modalDialog.js';

import {DOSSIER} from './accord.js';

const RACCOURCI = 'choose-ambiance';
const POLICE = 'font-family: "JetBrainsMono Nerd Font"; font-weight: bold;';
const LARGEUR_LISTE = 320;
const LARGEUR_APERCU = 960;
const DUREE_APERCU = 200;
const DUREE_FONDU = 400;
const PAS_ATTENTE = 40;
const PAS_CALMES = 3;
const ATTENTE_MAXIMALE = 2500;
const TEINTES_FAMILLES = {
    Black: '#000000',
    Pink: '#f48fb1',
    Red: '#e53935',
    Orange: '#fb8c00',
    Green: '#43a047',
    Blue: '#1e88e5',
    Purple: '#9575cd',
    Grey: '#9e9e9e',
};
const TEINTE_INCONNUE = '#ffffff';
const DOSSIER_FONDS = GLib.build_filenamev([DOSSIER, 'wallpapers']);
const CACHE = GLib.build_filenamev([GLib.get_user_cache_dir(), 'violette']);
const COMMANDE = GLib.build_filenamev([GLib.get_home_dir(), '.local', 'bin', 'accord']);

function lancer(...parametres) {
    const processus = Gio.Subprocess.new([COMMANDE, ...parametres], Gio.SubprocessFlags.STDERR_PIPE);
    return new Promise((resolve, reject) => processus.communicate_utf8_async(null, null, (p, resultat) => {
        try {
            const [, , erreur] = p.communicate_utf8_finish(resultat);
            if (p.get_successful())
                resolve();
            else
                reject(new Error(erreur));
        } catch (e) {
            reject(e);
        }
    }));
}

function images(sousDossier) {
    const dossier = Gio.File.new_for_path(GLib.build_filenamev([DOSSIER_FONDS, sousDossier]));
    if (!dossier.query_exists(null))
        return [];
    const contenu = dossier.enumerate_children(
        'standard::name,standard::content-type', Gio.FileQueryInfoFlags.NONE, null);
    const trouvees = [];
    let info;
    while ((info = contenu.next_file(null))) {
        if (info.get_content_type()?.startsWith('image/'))
            trouvees.push(sousDossier ? `${sousDossier}/${info.get_name()}` : info.get_name());
    }
    return trouvees;
}

function lireJson(chemin) {
    try {
        return JSON.parse(new TextDecoder().decode(GLib.file_get_contents(chemin)[1]));
    } catch (e) {
        if (!e.matches?.(GLib.FileError, GLib.FileError.NOENT))
            console.warn(`Violette, ${chemin} : ${e.message}`);
        return {};
    }
}

function fonds() {
    const catalogue = lireJson(GLib.build_filenamev([DOSSIER_FONDS, 'catalogue.json']));
    const presents = new Set([...images(''), ...images('official')]);
    const connus = Object.keys(catalogue).filter(nom => presents.has(nom));
    const ajoutes = [...presents].filter(nom => !(nom in catalogue)).sort();
    return [...connus, ...ajoutes].map(nom => {
        const base = GLib.path_get_basename(nom).replace(/\.[^.]*$/, '');
        const vignette = GLib.build_filenamev([CACHE, 'vignettes', `${base}.png`]);
        const image = GLib.build_filenamev([DOSSIER_FONDS, nom]);
        return {
            nom,
            image,
            apercu: GLib.file_test(vignette, GLib.FileTest.EXISTS) ? vignette : image,
            titre: catalogue[nom]?.nom ?? base,
            famille: catalogue[nom]?.famille ?? 'My wallpapers',
        };
    });
}

async function choisir(image) {
    await lancer('prepare', image);
    const capture = figerEcran();
    try {
        await lancer('apply', image);
        await bureauCalme();
    } finally {
        capture.ease({
            opacity: 0,
            duration: DUREE_FONDU,
            mode: Clutter.AnimationMode.EASE_IN_OUT_QUAD,
            onStopped: () => capture.hide(),
        });
    }
}

function figerEcran() {
    const capture = Main.layoutManager.screenTransition;
    capture.ease = () => {};
    try {
        capture.run();
    } finally {
        delete capture.ease;
    }
    return capture;
}

function bureauCalme() {
    return new Promise(resolve => {
        const debut = GLib.get_monotonic_time();
        let precedent = debut;
        let calmes = 0;
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, PAS_ATTENTE, () => {
            const instant = GLib.get_monotonic_time();
            const bloque = instant - precedent > PAS_ATTENTE * 1500;
            const fondEnCharge = Main.layoutManager._bgManagers.some(fond => fond._newBackgroundActor);
            calmes = bloque || fondEnCharge ? 0 : calmes + 1;
            precedent = instant;
            if (calmes < PAS_CALMES && instant - debut < ATTENTE_MAXIMALE * 1000)
                return GLib.SOURCE_CONTINUE;
            resolve();
            return GLib.SOURCE_REMOVE;
        });
    });
}

export class Ambiances {
    constructor(extension) {
        this._dialogue = null;
        Main.wm.addKeybinding(RACCOURCI, extension.getSettings(),
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.SYSTEM_MODAL,
            () => this._basculer());
    }

    _basculer() {
        if (this._dialogue)
            this._dialogue.close();
        else if (Main.actionMode !== Shell.ActionMode.SYSTEM_MODAL)
            this._ouvrir();
    }

    _ouvrir() {
        const trouves = fonds();
        if (!trouves.length)
            return;
        const pastilles = lireJson(GLib.build_filenamev([CACHE, 'pastilles.json']));
        const actuel = new Gio.Settings({schema_id: 'org.gnome.desktop.background'})
            .get_string('picture-uri-dark');
        const {width} = Main.layoutManager.currentMonitor;
        const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
        const largeur = Math.min(LARGEUR_APERCU, Math.round(width * 0.55 / scaleFactor));
        const hauteur = Math.round(largeur * 9 / 16);

        const dialogue = new ModalDialog();
        const liste = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style: 'spacing: 6px; padding-right: 8px;',
        });
        const defilement = new St.ScrollView({
            child: liste,
            hscrollbar_policy: St.PolicyType.NEVER,
            style: `width: ${LARGEUR_LISTE}px; height: ${hauteur}px;`,
        });
        const apercu = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            style: `width: ${largeur}px; height: ${hauteur}px;`,
        });
        const montrer = image => {
            const texture = St.TextureCache.get_default().load_file_async(
                Gio.File.new_for_path(image), largeur, hauteur, scaleFactor, 1);
            const cadre = new St.Bin({child: texture, opacity: 0});
            texture.connect('notify::content', () => cadre.ease({
                opacity: 255,
                duration: DUREE_APERCU,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => {
                    while (apercu.first_child !== cadre)
                        apercu.first_child.destroy();
                },
            }));
            apercu.add_child(cadre);
        };
        const groupes = new Map();
        let courante = null;

        for (const fond of trouves) {
            if (!groupes.has(fond.famille))
                groupes.set(fond.famille, this._groupe(liste, fond.famille));
            const actif = decodeURIComponent(actuel).endsWith(`/wallpapers/${fond.nom}`);
            const ligne = this._ligne(fond.titre, pastilles[fond.nom] ?? [], actif);
            ligne.connect('clicked', () => {
                dialogue.close();
                choisir(fond.image).catch(e => Main.notifyError('Violette', e.message));
            });
            ligne.connect('notify::hover', () => ligne.hover && ligne.grab_key_focus());
            ligne.connect('key-focus-in', () => {
                montrer(fond.apercu);
                ensureActorVisibleInScrollView(defilement, ligne);
            });
            groupes.get(fond.famille).add_child(ligne);
            if (actif || !courante)
                courante = ligne;
        }

        const contenu = new St.BoxLayout({style: 'spacing: 24px;'});
        contenu.add_child(defilement);
        contenu.add_child(apercu);
        dialogue.contentLayout.add_child(contenu);
        dialogue.addButton({label: 'Close', action: () => dialogue.close(), key: Clutter.KEY_Escape})
            .style = POLICE;
        global.focus_manager.add_group(liste);
        dialogue.connect('destroy', () => (this._dialogue = null));
        dialogue.connect('opened', () => ensureActorVisibleInScrollView(defilement, courante));
        dialogue.setInitialKeyFocus(courante);
        dialogue.open();
        this._dialogue = dialogue;
    }

    _groupe(liste, famille) {
        const groupe = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, style: 'spacing: 2px;'});
        if (liste.get_n_children()) {
            groupe.add_child(new St.Widget({
                style: `height: 1px; margin: 0 12px; background-color: ${TEINTES_FAMILLES[famille] ?? TEINTE_INCONNUE};`,
                opacity: 100,
            }));
        }
        liste.add_child(groupe);
        return groupe;
    }

    _ligne(titre, couleurs, actif) {
        const contenu = new St.BoxLayout({x_expand: true, style: 'spacing: 3px;'});
        contenu.add_child(new St.Label({text: actif ? `✓ ${titre}` : titre, x_expand: true}));
        for (const couleur of couleurs) {
            contenu.add_child(new St.Widget({
                style: `background-color: ${couleur}; width: 12px; height: 12px; ` +
                    'border-radius: 6px; border: 1px solid rgba(128, 128, 128, 0.7);',
                y_align: Clutter.ActorAlign.CENTER,
            }));
        }
        return new St.Button({
            style_class: 'violette-ligne',
            style: POLICE,
            can_focus: true,
            child: contenu,
        });
    }

    destroy() {
        Main.wm.removeKeybinding(RACCOURCI);
        this._dialogue?.destroy();
    }
}
