import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {FICHIER, lireAccord} from './accord.js';
import {AltTab} from './altTab.js';
import {Ambiances} from './ambiances.js';
import {Animations} from './animations.js';
import {IconSizing} from './iconSizing.js';
import {Menus} from './menus.js';
import {OverviewBackground} from './overviewBackground.js';
import {PurpleIcons} from './purpleIcons.js';
import {Tooltips} from './tooltips.js';
import {Verrou} from './lockScreen.js';

const EFFECTS_IN_APPLY_ORDER = [Animations, Menus, OverviewBackground, Ambiances, AltTab, IconSizing, PurpleIcons, Tooltips];

export default class Violette extends Extension {
    enable() {
        lireAccord();
        this._effects = null;
        this._lockScreen = this._create(Verrou);
        this._monitor = Gio.File.new_for_path(FICHIER).monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', (_monitor, _file, _other, event) => {
            if (event === Gio.FileMonitorEvent.CHANGES_DONE_HINT)
                this._reload();
        });
        this._session = Main.sessionMode.connect('updated', () => this._followSession());
        this._followSession();
    }

    _reload() {
        lireAccord();
        this._stopDesktop();
        this._lockScreen?.destroy();
        this._lockScreen = this._create(Verrou);
        this._followSession();
    }

    _followSession() {
        if (Main.sessionMode.isLocked)
            this._stopDesktop();
        else
            this._startDesktop();
    }

    _create(Effect) {
        try {
            return new Effect(this);
        } catch (e) {
            console.error(`Violette, ${Effect.name}: ${e.message}\n${e.stack}`);
            return null;
        }
    }

    _startDesktop() {
        if (this._effects)
            return;
        this._effects = EFFECTS_IN_APPLY_ORDER.map(Effect => this._create(Effect)).filter(Boolean);
        this._scanDock();
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            this._scanDock();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _scanDock() {
        const visit = (actor, button) => {
            if (actor instanceof St.Button)
                button = actor;
            if (actor instanceof St.Widget && actor.has_style_class_name('overview-icon')) {
                this._forEachEffect(effect => effect.icon?.(actor, button));
                return;
            }
            actor.get_children().forEach(child => visit(child, button));
            if (actor.label instanceof St.Label && actor.label.has_style_class_name('dash-label'))
                this._forEachEffect(effect => effect.tooltip?.(actor));
        };
        for (const actor of Main.layoutManager.uiGroup.get_children()) {
            if (actor.name === 'dashtodockContainer')
                visit(actor, null);
        }
    }

    _forEachEffect(action) {
        for (const effect of this._effects) {
            try {
                action(effect);
            } catch (e) {
                console.error(`Violette, ${effect.constructor.name}: ${e.message}\n${e.stack}`);
            }
        }
    }

    _stopDesktop() {
        if (!this._effects)
            return;
        GLib.source_remove(this._timer);
        this._timer = null;
        this._effects.reverse();
        this._forEachEffect(effect => effect.destroy());
        this._effects = null;
    }

    disable() {
        this._monitor.cancel();
        this._monitor = null;
        Main.sessionMode.disconnect(this._session);
        this._stopDesktop();
        this._lockScreen?.destroy();
        this._lockScreen = null;
    }
}
