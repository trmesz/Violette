import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {AltTab} from './altTab.js';
import {Bulles} from './bulles.js';
import {IconesViolettes} from './iconesViolettes.js';
import {TailleIcones} from './tailleIcones.js';

// L'ordre compte : la taille est ajustée avant que les bulles lisent l'icône.
const EFFETS = [AltTab, TailleIcones, IconesViolettes, Bulles];

export default class Violette extends Extension {
    enable() {
        this._effets = [];
        // un effet en panne (mise à jour de GNOME…) n'empêche pas les autres
        for (const Effet of EFFETS) {
            try {
                this._effets.push(new Effet());
            } catch (e) {
                console.error(`Violette, ${Effet.name} : ${e.message}\n${e.stack}`);
            }
        }
        this._parcourir();
        // le dock ajoute des icônes quand on ouvre une application
        this._minuteur = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            this._parcourir();
            return GLib.SOURCE_CONTINUE;
        });
    }

    // un seul parcours du dock pour tous les effets
    _parcourir() {
        const visiter = (acteur, dansLeDock, bouton) => {
            const dock = dansLeDock || acteur.name === 'dashtodockContainer';
            if (acteur instanceof St.Button)
                bouton = acteur;
            if (dock && acteur instanceof St.Widget && acteur.has_style_class_name('overview-icon')) {
                this._chacun(effet => effet.icone?.(acteur, bouton));
                return;
            }
            acteur.get_children().forEach(enfant => visiter(enfant, dock, bouton));
            // après les icônes : la couleur de la bulle se lit sur l'icône recadrée
            if (dock && acteur.label instanceof St.Label &&
                acteur.label.has_style_class_name('dash-label'))
                this._chacun(effet => effet.bulle?.(acteur));
        };
        visiter(Main.layoutManager.uiGroup, false, null);
    }

    _chacun(action) {
        for (const effet of this._effets) {
            try {
                action(effet);
            } catch (e) {
                console.error(`Violette, ${effet.constructor.name} : ${e.message}\n${e.stack}`);
            }
        }
    }

    disable() {
        GLib.source_remove(this._minuteur);
        this._minuteur = null;
        this._effets.reverse();
        this._chacun(effet => effet.destroy());
        this._effets = null;
    }
}
