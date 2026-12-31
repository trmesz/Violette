import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {AltTab} from './altTab.js';
import {IconSizing} from './iconSizing.js';
import {PurpleIcons} from './purpleIcons.js';
import {Tooltips} from './tooltips.js';

const EFFECTS_IN_APPLY_ORDER = [AltTab, IconSizing, PurpleIcons, Tooltips];

export default class Violette extends Extension {
    enable() {
        this._effects = [];
        for (const Effect of EFFECTS_IN_APPLY_ORDER) {
            try {
                this._effects.push(new Effect());
            } catch (e) {
                console.error(`Violette, ${Effect.name}: ${e.message}\n${e.stack}`);
            }
        }
        this._scanDock();
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            this._scanDock();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _scanDock() {
        const visit = (actor, insideDock, button) => {
            const dock = insideDock || actor.name === 'dashtodockContainer';
            if (actor instanceof St.Button)
                button = actor;
            if (dock && actor instanceof St.Widget && actor.has_style_class_name('overview-icon')) {
                this._forEachEffect(effect => effect.icon?.(actor, button));
                return;
            }
            actor.get_children().forEach(child => visit(child, dock, button));
            if (dock && actor.label instanceof St.Label &&
                actor.label.has_style_class_name('dash-label'))
                this._forEachEffect(effect => effect.tooltip?.(actor));
        };
        visit(Main.layoutManager.uiGroup, false, null);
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

    disable() {
        GLib.source_remove(this._timer);
        this._timer = null;
        this._effects.reverse();
        this._forEachEffect(effect => effect.destroy());
        this._effects = null;
    }
}
