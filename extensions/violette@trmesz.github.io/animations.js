import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export const COURBE = Clutter.AnimationMode.EASE_OUT_QUINT;
const DUREE_GLISSE = 400;
export const DUREE_OUVERTURE = 350;
export const DUREE_FERMETURE = 200;
export const ECHELLE_POPIN = 0.85;
const ECART_MINIMAL = 10;
const TYPES = [Meta.WindowType.NORMAL, Meta.WindowType.DIALOG, Meta.WindowType.MODAL_DIALOG];

function popin(wm, acteur) {
    acteur.ease = parametres => {
        delete acteur.ease;
        const ouverture = wm._mapping.has(acteur);
        if (!ouverture && !wm._destroying.has(acteur)) {
            acteur.ease(parametres);
            return;
        }
        acteur.set_pivot_point(0.5, 0.5);
        if (ouverture)
            acteur.set_scale(ECHELLE_POPIN, ECHELLE_POPIN);
        const echelle = ouverture ? 1 : ECHELLE_POPIN;
        acteur.ease({
            ...parametres,
            opacity: ouverture ? 255 : 0,
            scale_x: echelle,
            scale_y: echelle,
            duration: ouverture ? DUREE_OUVERTURE : DUREE_FERMETURE,
            mode: COURBE,
        });
    };
}

export class Animations {
    constructor() {
        this._rectangles = new Map();
        this._attentes = new Map();
        this._saisie = null;
        this._injections = new InjectionManager();
        this._injections.overrideMethod(Main.wm, '_shouldAnimateActor',
            original => function (acteur, types) {
                const anime = original.call(this, acteur, types);
                if (anime)
                    popin(this, acteur);
                return anime;
            });
        global.display.connectObject(
            'window-created', (_display, fenetre) => this._suivre(fenetre),
            'grab-op-begin', (_display, fenetre) => (this._saisie = fenetre),
            'grab-op-end', () => (this._saisie = null),
            this);
        global.get_window_actors().forEach(acteur => this._suivre(acteur.meta_window));
    }

    _suivre(fenetre) {
        if (!TYPES.includes(fenetre.window_type) || this._rectangles.has(fenetre))
            return;
        this._rectangles.set(fenetre, fenetre.get_frame_rect());
        fenetre.connectObject(
            'position-changed', () => this._prevoir(fenetre),
            'size-changed', () => this._prevoir(fenetre),
            'unmanaged', () => this._oublier(fenetre),
            this);
    }

    _prevoir(fenetre) {
        const acteur = fenetre.get_compositor_private();
        if (!acteur || this._attentes.has(fenetre))
            return;
        const avant = this._rectangles.get(fenetre);
        const depart = {
            x: avant.x + acteur.translation_x,
            y: avant.y + acteur.translation_y,
            width: avant.width * acteur.scale_x,
            height: avant.height * acteur.scale_y,
        };
        this._attentes.set(fenetre, global.compositor.get_laters().add(
            Meta.LaterType.BEFORE_REDRAW, () => {
                this._attentes.delete(fenetre);
                this._glisser(fenetre, depart);
                return GLib.SOURCE_REMOVE;
            }));
    }

    _glisser(fenetre, depart) {
        const arrivee = fenetre.get_frame_rect();
        this._rectangles.set(fenetre, arrivee);
        const acteur = fenetre.get_compositor_private();
        if (!acteur?.mapped || !this._libre(fenetre, acteur))
            return;
        const ecart = Math.abs(arrivee.x - depart.x) + Math.abs(arrivee.y - depart.y) +
            Math.abs(arrivee.width - depart.width) + Math.abs(arrivee.height - depart.height);
        if (ecart < ECART_MINIMAL || !depart.width || !depart.height)
            return;
        acteur.remove_all_transitions();
        acteur.set_pivot_point(
            (arrivee.x - acteur.x) / acteur.width,
            (arrivee.y - acteur.y) / acteur.height);
        acteur.set({
            translation_x: depart.x - arrivee.x,
            translation_y: depart.y - arrivee.y,
            scale_x: depart.width / arrivee.width,
            scale_y: depart.height / arrivee.height,
        });
        acteur.ease({
            translation_x: 0,
            translation_y: 0,
            scale_x: 1,
            scale_y: 1,
            duration: DUREE_GLISSE,
            mode: COURBE,
            onStopped: termine => termine && acteur.set_pivot_point(0, 0),
        });
    }

    _libre(fenetre, acteur) {
        return this._saisie !== fenetre && !Main.overview.visible && !acteur.__animationInfo &&
            !Main.wm._mapping.has(acteur) && !Main.wm._destroying.has(acteur);
    }

    _oublier(fenetre) {
        const attente = this._attentes.get(fenetre);
        if (attente)
            global.compositor.get_laters().remove(attente);
        this._attentes.delete(fenetre);
        this._rectangles.delete(fenetre);
        fenetre.disconnectObject(this);
    }

    destroy() {
        this._injections.clear();
        global.display.disconnectObject(this);
        for (const fenetre of this._rectangles.keys())
            this._oublier(fenetre);
        this._injections = this._rectangles = this._attentes = this._saisie = null;
    }
}
