// Teinte les fenêtres de l'Alt-Tab en violet, sauf celle qui est sélectionnée.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as SwitcherPopup from 'resource:///org/gnome/shell/ui/switcherPopup.js';

import {TEINTE} from './teinte.js';

const NOM = 'violette-alttab';

export class AltTab {
    constructor() {
        this._remplacements = new InjectionManager();

        // à chaque changement de sélection : couleurs réelles pour l'élément choisi,
        // violet pour les autres, et un petit rebond comme dans le dock
        this._remplacements.overrideMethod(SwitcherPopup.SwitcherList.prototype, 'highlight',
            original => function (index, justOutline) {
                const avant = this._highlighted;
                original.call(this, index, justOutline);
                this._items.forEach((bouton, i) => {
                    const image = bouton.child;
                    let effet = image.get_effect(NOM);
                    if (!effet) {
                        effet = new Clutter.ColorizeEffect({tint: new Cogl.Color(TEINTE)});
                        image.add_effect_with_name(NOM, effet);
                    }
                    effet.enabled = i !== index;
                });
                const choisie = this._items[index]?.child;
                if (choisie && avant !== index) {
                    choisie.set_pivot_point(0.5, 0.5);
                    choisie.set_scale(0.9, 0.9);
                    choisie.ease({
                        scale_x: 1,
                        scale_y: 1,
                        duration: 260,
                        mode: Clutter.AnimationMode.EASE_OUT_BACK,
                    });
                }
            });

        // ouverture : le panneau grossit légèrement en apparaissant
        this._remplacements.overrideMethod(SwitcherPopup.SwitcherPopup.prototype, '_showImmediately',
            original => function () {
                const enAttente = this._initialDelayTimeoutId !== 0;
                original.call(this);
                if (!enAttente || !this._switcherList)
                    return;
                const liste = this._switcherList;
                liste.set_pivot_point(0.5, 0.5);
                liste.set_scale(0.92, 0.92);
                liste.ease({
                    scale_x: 1,
                    scale_y: 1,
                    duration: 220,
                    mode: Clutter.AnimationMode.EASE_OUT_BACK,
                });
                this.opacity = 0;
                this.ease({opacity: 255, duration: 120, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            });
    }

    destroy() {
        this._remplacements.clear();
        this._remplacements = null;
    }
}
