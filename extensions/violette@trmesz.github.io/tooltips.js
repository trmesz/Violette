import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import {WindowPreview} from 'resource:///org/gnome/shell/ui/windowPreview.js';

import {ACCENT, PALETTE, colorFromFile} from './color.js';

const PINK = '#F38BA8';
const YELLOW = '#F9E2AF';
const GREEN = '#A6E3A1';
const LIGHT_GRAY = '#CDD0DA';
const TURQUOISE = '#94E2D5';
const PURPLE = '#D69EE6';

const CHOSEN_COLORS = {
    'Zen Browser': PINK,
    'Files': YELLOW,
    'Fichiers': YELLOW,
    'Terminal': GREEN,
    'Settings': LIGHT_GRAY,
    'Paramètres': LIGHT_GRAY,
    'Resources': TURQUOISE,
    'Ressources': TURQUOISE,
    'Obsidian': PURPLE,
};

function cyclesColors() {
    try {
        const path = GLib.build_filenamev([GLib.get_user_config_dir(), 'bulles-couleur']);
        return new TextDecoder().decode(GLib.file_get_contents(path)[1]).trim() === 'alternance';
    } catch {
        return false;
    }
}

function iconOf(actor) {
    if (actor instanceof St.Widget && actor.has_style_class_name('overview-icon') &&
        actor.icon instanceof St.Icon)
        return actor.icon.gicon;
    for (const child of actor.get_children()) {
        const found = iconOf(child);
        if (found)
            return found;
    }
    return null;
}

export class Tooltips {
    constructor() {
        this._theme = new St.IconTheme();
        this._fileColors = new Map();
        this._labels = new Map();
        this._cycleIndex = 0;
        this._theme.connectObject('changed', () => this._fileColors.clear(), this);

        const extension = this;
        this._injections = new InjectionManager();
        this._injections.overrideMethod(WindowPreview.prototype, 'showOverlay',
            original => function (...args) {
                original.apply(this, args);
                const app = Shell.WindowTracker.get_default().get_window_app(this.metaWindow);
                extension._colorize(this._title, app?.get_icon(), app?.get_name());
            });
    }

    tooltip(element) {
        this._colorize(element.label, iconOf(element));
    }

    _colorOf(gicon) {
        try {
            const file = gicon && this._theme.lookup_by_gicon(gicon, 64, 0)?.get_filename();
            if (!file || file.includes('-symbolic'))
                return ACCENT;
            if (!this._fileColors.has(file))
                this._fileColors.set(file, colorFromFile(file));
            return this._fileColors.get(file);
        } catch (e) {
            console.warn(`Violette, tooltips: ${e.message}`);
            return ACCENT;
        }
    }

    _colorize(label, gicon, name) {
        const isNew = !this._labels.has(label);
        this._labels.set(label, {gicon, name});
        if (!isNew)
            return;
        label.connectObject(
            'notify::visible', () => label.visible && this._paint(label),
            'destroy', () => this._labels.delete(label), this);
        this._paint(label);
    }

    _paint(label) {
        const {gicon, name} = this._labels.get(label);
        const color = cyclesColors()
            ? PALETTE[this._cycleIndex++ % PALETTE.length]
            : CHOSEN_COLORS[name ?? label.text] ?? this._colorOf(gicon);
        label.style = `color: ${color};`;
    }

    destroy() {
        this._injections.clear();
        this._theme.disconnectObject(this);
        for (const label of this._labels.keys()) {
            label.disconnectObject(this);
            label.style = null;
        }
        this._injections = this._theme = null;
        this._fileColors = this._labels = null;
    }
}
