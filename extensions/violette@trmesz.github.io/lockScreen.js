import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {UnlockDialog} from 'resource:///org/gnome/shell/ui/unlockDialog.js';

import {DOSSIER} from './accord.js';

const FLOU = 14;
const LUMINOSITE = 0.7;

export class Verrou {
    constructor() {
        this._feuille = Gio.File.new_for_path(GLib.build_filenamev([DOSSIER, 'verrou.css']));
        if (this._feuille.query_exists(null))
            this._theme().load_stylesheet(this._feuille);
        this._injections = new InjectionManager();
        this._injections.overrideMethod(UnlockDialog.prototype, '_updateBackgroundEffects',
            origine => function () {
                origine.call(this);
                const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
                for (const fond of this._backgroundGroup) {
                    fond.get_effect('blur')?.set({radius: FLOU * scaleFactor, brightness: LUMINOSITE});
                }
            });
        this._rafraichir();
    }

    _theme() {
        return St.ThemeContext.get_for_stage(global.stage).get_theme();
    }

    destroy() {
        this._theme().unload_stylesheet(this._feuille);
        this._injections.clear();
        this._injections = null;
        this._rafraichir();
    }

    _rafraichir() {
        Main.screenShield?._dialog?._updateBackgroundEffects();
    }
}
