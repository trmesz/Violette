import St from 'gi://St';

import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import {BoxPointer, PopupAnimation} from 'resource:///org/gnome/shell/ui/boxpointer.js';
import {ModalDialog} from 'resource:///org/gnome/shell/ui/modalDialog.js';

import {COURBE, DUREE_FERMETURE, DUREE_OUVERTURE, ECHELLE_POPIN} from './animations.js';

const GLISSE_DIALOGUE = 60;
const REDUIT = {scale_x: ECHELLE_POPIN, scale_y: ECHELLE_POPIN};
const AU_REPOS = {translation_x: 0, translation_y: 0, scale_x: 1, scale_y: 1};

function remplacerEase(acteur, animer, appeler) {
    acteur.ease = parametres => {
        delete acteur.ease;
        animer(parametres);
    };
    try {
        appeler();
    } finally {
        delete acteur.ease;
    }
}

function dialogueReduit() {
    const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
    return {...REDUIT, translation_y: GLISSE_DIALOGUE * scaleFactor};
}

export class Menus {
    constructor() {
        this._injections = new InjectionManager();

        this._injections.overrideMethod(BoxPointer.prototype, 'open',
            original => function (animate, onComplete) {
                remplacerEase(this, ({opacity, duration, mode, onComplete: terminer}) => {
                    if (animate & PopupAnimation.SLIDE)
                        this.set(REDUIT);
                    this.ease({...AU_REPOS, duration: duration && DUREE_OUVERTURE, mode: COURBE});
                    this.ease({opacity, duration, mode, onComplete: terminer});
                }, () => original.call(this, animate, onComplete));
            });

        this._injections.overrideMethod(BoxPointer.prototype, 'close',
            original => function (animate, onComplete) {
                remplacerEase(this, parametres => this.ease({
                    ...parametres,
                    ...animate & PopupAnimation.SLIDE ? REDUIT : {},
                    duration: parametres.duration && DUREE_FERMETURE,
                    mode: COURBE,
                }), () => original.call(this, animate, onComplete));
            });

        this._injections.overrideMethod(ModalDialog.prototype, '_fadeOpen',
            original => function () {
                original.call(this);
                if (!this._shouldFadeIn)
                    return;
                this.dialogLayout.set_pivot_point(0.5, 0.5);
                this.dialogLayout.set(dialogueReduit());
                this.dialogLayout.ease({...AU_REPOS, duration: DUREE_OUVERTURE, mode: COURBE});
            });

        this._injections.overrideMethod(ModalDialog.prototype, 'close',
            original => function (...parametresClose) {
                remplacerEase(this, parametres => {
                    const allure = {duration: DUREE_FERMETURE, mode: COURBE};
                    this.dialogLayout.ease({...dialogueReduit(), ...allure});
                    this.ease({...parametres, ...allure});
                }, () => original.apply(this, parametresClose));
            });
    }

    destroy() {
        this._injections.clear();
        this._injections = null;
    }
}
