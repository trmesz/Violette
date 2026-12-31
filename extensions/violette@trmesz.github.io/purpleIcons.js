import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as IconGrid from 'resource:///org/gnome/shell/ui/iconGrid.js';

import {TINT} from './tint.js';

const EFFECT_NAME = 'violette-dock';

function press() {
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

export class PurpleIcons {
    constructor() {
        this._injections = new InjectionManager();
        for (const method of ['animateZoomOut', 'animateZoomOutAtPos'])
            this._injections.overrideMethod(IconGrid.BaseIcon.prototype, method, () => press);
        this._buttons = new Map();
    }

    icon(image, button) {
        if (!button || this._buttons.has(image))
            return;
        const effect = new Clutter.ColorizeEffect({tint: new Cogl.Color(TINT)});
        effect.enabled = !button.hover;
        image.add_effect_with_name(EFFECT_NAME, effect);
        button.connectObject('notify::hover', () => {
            effect.enabled = !button.hover;
            image.queue_redraw();
        }, image);
        image.connectObject('destroy', () => this._buttons.delete(image), this);
        this._buttons.set(image, button);
    }

    destroy() {
        this._injections.clear();
        this._injections = null;
        for (const [image, button] of this._buttons) {
            button.disconnectObject(image);
            image.disconnectObject(this);
            image.remove_effect_by_name(EFFECT_NAME);
        }
        this._buttons = null;
    }
}
