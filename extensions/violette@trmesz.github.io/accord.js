import GLib from 'gi://GLib';

import {applyPalette} from './color.js';
import {setTint} from './tint.js';

export const DOSSIER = GLib.build_filenamev([GLib.get_user_config_dir(), 'violette']);
export const FICHIER = GLib.build_filenamev([DOSSIER, 'accord.json']);

export function lireAccord() {
    let accord = {};
    try {
        accord = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(FICHIER)[1]));
    } catch (e) {
        if (!e.matches?.(GLib.FileError, GLib.FileError.NOENT))
            console.warn(`Violette, accord : ${e.message}`);
    }
    applyPalette(accord);
    setTint(accord.clair);
}
