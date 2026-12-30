// Teinte les icônes du dock en violet ; les vraies couleurs reviennent au survol.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as IconGrid from 'resource:///org/gnome/shell/ui/iconGrid.js';

import {TEINTE} from './teinte.js';

const NOM = 'violette-dock';

// au lancement : l'icône s'enfonce puis revient (au lieu du zoom flou de GNOME)
function pression() {
    const image = this.child;
    if (!image)
        return;
    image.set_pivot_point(0.5, 0.5);
    image.ease({
        scale_x: 0.82,
        scale_y: 0.82,
        duration: 110,
        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        onComplete: () => image.ease({
            scale_x: 1,
            scale_y: 1,
            duration: 320,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
        }),
    });
}

export class IconesViolettes {
    constructor() {
        this._remplacements = new InjectionManager();
        for (const methode of ['animateZoomOut', 'animateZoomOutAtPos'])
            this._remplacements.overrideMethod(IconGrid.BaseIcon.prototype, methode, () => pression);
        this._icones = new Map(); // image -> bouton
    }

    icone(image, bouton) {
        if (!bouton || this._icones.has(image))
            return;
        const effet = new Clutter.ColorizeEffect({tint: new Cogl.Color(TEINTE)});
        effet.enabled = !bouton.hover;
        image.add_effect_with_name(NOM, effet);
        bouton.connectObject('notify::hover', () => {
            effet.enabled = !bouton.hover;
            image.queue_redraw();
        }, image);
        image.connectObject('destroy', () => this._icones.delete(image), this);
        this._icones.set(image, bouton);
    }

    destroy() {
        this._remplacements.clear();
        this._remplacements = null;
        for (const [image, bouton] of this._icones) {
            bouton.disconnectObject(image);
            image.disconnectObject(this);
            image.remove_effect_by_name(NOM);
        }
        this._icones = null;
    }
}
