import Shell from 'gi://Shell';
import St from 'gi://St';

import {BackgroundManager} from 'resource:///org/gnome/shell/ui/background.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const BLUR_RADIUS = 60;
const BRIGHTNESS = 0.55;

export class OverviewBackground {
    constructor() {
        this._managers = [];
        this._container = new St.Widget();
        Main.layoutManager.overviewGroup.insert_child_at_index(this._container, 0);
        Main.layoutManager.connectObject('monitors-changed', () => this._build(), this);
        this._build();
    }

    _build() {
        this._clear();
        const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
        for (const {index, x, y, width, height} of Main.layoutManager.monitors) {
            const widget = new St.Widget({x, y, width, height});
            widget.add_effect(new Shell.BlurEffect({
                radius: BLUR_RADIUS * scaleFactor,
                brightness: BRIGHTNESS,
                mode: Shell.BlurMode.ACTOR,
            }));
            this._container.add_child(widget);
            this._managers.push(new BackgroundManager({
                container: widget,
                monitorIndex: index,
                controlPosition: false,
            }));
        }
    }

    _clear() {
        this._managers.forEach(manager => manager.destroy());
        this._managers = [];
        this._container.destroy_all_children();
    }

    destroy() {
        Main.layoutManager.disconnectObject(this);
        this._clear();
        this._container.destroy();
        this._container = null;
    }
}
