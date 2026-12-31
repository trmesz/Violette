import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as SwitcherPopup from 'resource:///org/gnome/shell/ui/switcherPopup.js';

import {TINT} from './tint.js';

const EFFECT_NAME = 'violette-alttab';

export class AltTab {
    constructor() {
        this._injections = new InjectionManager();

        this._injections.overrideMethod(SwitcherPopup.SwitcherList.prototype, 'highlight',
            original => function (index, justOutline) {
                const previous = this._highlighted;
                original.call(this, index, justOutline);
                this._items.forEach((button, i) => {
                    const image = button.child;
                    let effect = image.get_effect(EFFECT_NAME);
                    if (!effect) {
                        effect = new Clutter.ColorizeEffect({tint: new Cogl.Color(TINT)});
                        image.add_effect_with_name(EFFECT_NAME, effect);
                    }
                    effect.enabled = i !== index;
                });
                const selected = this._items[index]?.child;
                if (selected && previous !== index) {
                    selected.set_pivot_point(0.5, 0.5);
                    selected.set_scale(0.9, 0.9);
                    selected.ease({
                        scale_x: 1,
                        scale_y: 1,
                        duration: 260,
                        mode: Clutter.AnimationMode.EASE_OUT_BACK,
                    });
                }
            });

        this._injections.overrideMethod(SwitcherPopup.SwitcherPopup.prototype, '_showImmediately',
            original => function () {
                const pending = this._initialDelayTimeoutId !== 0;
                original.call(this);
                if (!pending || !this._switcherList)
                    return;
                const list = this._switcherList;
                list.set_pivot_point(0.5, 0.5);
                list.set_scale(0.92, 0.92);
                list.ease({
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
        this._injections.clear();
        this._injections = null;
    }
}
