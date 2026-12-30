import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {WindowPreview} from 'resource:///org/gnome/shell/ui/windowPreview.js';

import {ACCENT, PALETTE, couleurDuFichier} from './couleur.js';

// Couleurs choisies pour les applications dont l'icône est violette ou sans couleur
// avec ce thème d'icônes. Le nom est celui affiché au survol. Les autres
// applications prennent la couleur de leur icône.
const CHOISIES = {
    'Zen Browser': '#F38BA8', // rose
    'Fichiers': '#F9E2AF', // jaune
    'Terminal': '#A6E3A1', // vert
    'Paramètres': '#CDD0DA', // gris clair
    'Ressources': '#94E2D5', // turquoise
    'Obsidian': '#D69EE6', // violet
};

// Réglage, lu à chaque survol (effet immédiat) : le fichier ~/.config/bulles-couleur
// contient « alternance » pour changer de couleur à chaque survol. Sinon (ou sans
// fichier), chaque application garde sa couleur.
function alternance() {
    try {
        const chemin = GLib.build_filenamev([GLib.get_user_config_dir(), 'bulles-couleur']);
        return new TextDecoder().decode(GLib.file_get_contents(chemin)[1]).trim() === 'alternance';
    } catch {
        return false;
    }
}

// icône de l'application dans un élément du dock
function iconeDe(acteur) {
    if (acteur instanceof St.Widget && acteur.has_style_class_name('overview-icon') &&
        acteur.icon instanceof St.Icon)
        return acteur.icon.gicon;
    for (const enfant of acteur.get_children()) {
        const trouvee = iconeDe(enfant);
        if (trouvee)
            return trouvee;
    }
    return null;
}

export default class BullesCouleur extends Extension {
    enable() {
        this._theme = new St.IconTheme();
        this._connues = new Map(); // fichier d'icône -> couleur
        this._etiquettes = new Map(); // bulle -> {gicon, nom} de son application
        this._rang = 0;
        this._theme.connectObject('changed', () => this._connues.clear(), this);

        // titres des fenêtres dans la vue d'ensemble
        const extension = this;
        this._injections = new InjectionManager();
        this._injections.overrideMethod(WindowPreview.prototype, 'showOverlay',
            original => function (...args) {
                original.apply(this, args);
                const app = Shell.WindowTracker.get_default().get_window_app(this.metaWindow);
                extension._colorer(this._title, app?.get_icon(), app?.get_name());
            });

        this._parcourir();
        // le dock ajoute des icônes quand on ouvre une application
        this._minuteur = setInterval(() => this._parcourir(), 500);
    }

    _parcourir() {
        const visiter = (acteur, dansLeDock) => {
            const dock = dansLeDock || acteur.name === 'dashtodockContainer';
            if (dock && acteur.label instanceof St.Label &&
                acteur.label.has_style_class_name('dash-label'))
                this._colorer(acteur.label, iconeDe(acteur));
            else
                acteur.get_children().forEach(enfant => visiter(enfant, dock));
        };
        visiter(Main.layoutManager.uiGroup, false);
    }

    _couleur(gicon) {
        try {
            const fichier = gicon && this._theme.lookup_by_gicon(gicon, 64, 0)?.get_filename();
            if (!fichier || fichier.includes('-symbolic'))
                return ACCENT;
            if (!this._connues.has(fichier))
                this._connues.set(fichier, couleurDuFichier(fichier));
            return this._connues.get(fichier);
        } catch (e) {
            console.warn(`bulles-couleur : ${e.message}`);
            return ACCENT;
        }
    }

    // nom : absent pour le dock, où la bulle affiche déjà le nom de l'application
    _colorer(etiquette, gicon, nom) {
        const nouvelle = !this._etiquettes.has(etiquette);
        this._etiquettes.set(etiquette, {gicon, nom});
        if (!nouvelle)
            return;
        etiquette.connectObject(
            'notify::visible', () => etiquette.visible && this._peindre(etiquette),
            'destroy', () => this._etiquettes.delete(etiquette), this);
        this._peindre(etiquette);
    }

    _peindre(etiquette) {
        const {gicon, nom} = this._etiquettes.get(etiquette);
        const couleur = alternance()
            ? PALETTE[this._rang++ % PALETTE.length]
            : CHOISIES[nom ?? etiquette.text] ?? this._couleur(gicon);
        etiquette.style = `color: ${couleur};`;
    }

    disable() {
        clearInterval(this._minuteur);
        this._injections.clear();
        this._theme.disconnectObject(this);
        for (const etiquette of this._etiquettes.keys()) {
            etiquette.disconnectObject(this);
            etiquette.style = null;
        }
        this._minuteur = this._injections = this._theme = null;
        this._connues = this._etiquettes = null;
    }
}
