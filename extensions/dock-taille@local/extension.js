import Gio from 'gi://Gio';
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// Aucune image n'est étirée : on recadre la source (le SVG reste vectoriel,
// un PNG garde ses pixels) et GNOME la dessine directement à la taille du dock.

// part de la case que l'icône doit remplir (1 = comme Steam)
const CIBLE_ROND = 1.0;
const CIBLE_CARRE = 0.92; // un carré paraît plus gros qu'un disque
const ECHELLE_MIN = 0.9;
const ECHELLE_MAX = 1.35;
// icônes laissées telles quelles (début du nom)
const IGNOREES = ['user-trash'];

export default class DockTaille extends Extension {
    enable() {
        this._dossier = GLib.build_filenamev([GLib.get_user_cache_dir(), 'dock-taille']);
        GLib.mkdir_with_parents(this._dossier, 0o700);
        this._theme = new St.IconTheme();
        this._recadrees = new Map(); // source -> icône recadrée (ou null)
        this._vues = new Map(); // St.Icon -> {origine, posee}
        // changement de thème d'icônes : tout refaire
        this._theme.connectObject('changed', () => {
            this._recadrees.clear();
            this._restaurer();
        }, this);
        this._parcourir();
        this._minuteur = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            this._parcourir();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _parcourir() {
        const visiter = (acteur, dansLeDock) => {
            const dock = dansLeDock || acteur.name === 'dashtodockContainer';
            if (dock && acteur instanceof St.Widget && acteur.has_style_class_name('overview-icon')) {
                if (acteur.icon instanceof St.Icon)
                    this._ajuster(acteur.icon);
            } else {
                acteur.get_children().forEach(enfant => visiter(enfant, dock));
            }
        };
        visiter(Main.layoutManager.uiGroup, false);
    }

    _ajuster(icone) {
        const gicon = icone.gicon;
        const vue = this._vues.get(icone);
        if (!gicon || vue?.posee === gicon)
            return;
        if (!vue)
            icone.connectObject('destroy', () => this._vues.delete(icone), this);

        const posee = this._recadrer(gicon) ?? gicon;
        this._vues.set(icone, {origine: gicon, posee});
        if (posee !== gicon)
            icone.gicon = posee;
    }

    // renvoie une version recadrée de l'icône, ou null pour la laisser telle quelle
    _recadrer(gicon) {
        const noms = gicon instanceof Gio.ThemedIcon ? gicon.get_names() : [];
        const nom = noms[0] ?? '';
        if (nom.endsWith('-symbolic') || IGNOREES.some(i => nom.startsWith(i)))
            return null;
        try {
            // 512 : on part de la plus grande version disponible
            const source = gicon instanceof Gio.FileIcon
                ? gicon.get_file().get_path()
                : this._theme.lookup_by_gicon(gicon, 512, 0)?.get_filename();
            if (!source || source.endsWith('-symbolic.svg'))
                return null;
            if (!this._recadrees.has(source))
                this._recadrees.set(source, this._fabriquer(source));
            return this._recadrees.get(source);
        } catch (e) {
            console.warn(`dock-taille : ${e.message}`);
            return null;
        }
    }

    _fabriquer(source) {
        const svg = source.endsWith('.svg');
        const image = svg
            ? GdkPixbuf.Pixbuf.new_from_file_at_scale(source, 256, 256, true)
            : GdkPixbuf.Pixbuf.new_from_file(source);
        const cadre = this._mesurer(image);
        if (!cadre)
            return null;
        const date = Gio.File.new_for_path(source)
            .query_info('time::modified', Gio.FileQueryInfoFlags.NONE, null)
            .get_modification_date_time().to_unix();
        const cle = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5,
            `${source} ${date} ${CIBLE_ROND} ${CIBLE_CARRE}`, -1);
        const sortie = GLib.build_filenamev([this._dossier, `${cle}.${svg ? 'svg' : 'png'}`]);
        if (svg) {
            if (!this._recadrerSvg(source, sortie, image.get_width(), cadre))
                return null;
        } else {
            this._recadrerImage(image, sortie, cadre);
        }
        return new Gio.FileIcon({file: Gio.File.new_for_path(sortie)});
    }

    // carré (en pixels de l'image) dans lequel le dessin occupe la part voulue
    _mesurer(image) {
        if (!image.get_has_alpha())
            return null;
        const pixels = image.get_pixels();
        const ligne = image.get_rowstride();
        const largeurImage = image.get_width(), hauteurImage = image.get_height();
        let x0 = largeurImage, y0 = hauteurImage, x1 = -1, y1 = -1, pleins = 0;
        for (let y = 0; y < hauteurImage; y++) {
            for (let x = 0; x < largeurImage; x++) {
                if (pixels[y * ligne + x * 4 + 3] <= 40)
                    continue;
                x0 = Math.min(x0, x);
                y0 = Math.min(y0, y);
                x1 = Math.max(x1, x);
                y1 = Math.max(y1, y);
                pleins++;
            }
        }
        if (x1 < 0)
            return null;
        const largeur = x1 - x0 + 1, hauteur = y1 - y0 + 1;
        const cible = pleins / (largeur * hauteur) > 0.88 ? CIBLE_CARRE : CIBLE_ROND;
        const entier = Math.max(largeurImage, hauteurImage);
        const echelle = Math.min(ECHELLE_MAX, Math.max(ECHELLE_MIN,
            cible * entier / Math.max(largeur, hauteur)));
        if (Math.abs(echelle - 1) < 0.02)
            return null; // déjà à la bonne taille
        const cote = entier / echelle;
        return {x: (x0 + x1 + 1 - cote) / 2, y: (y0 + y1 + 1 - cote) / 2, cote};
    }

    // on ne change que le cadrage (viewBox) : les tracés restent intacts
    _recadrerSvg(source, sortie, largeurRendue, cadre) {
        const texte = new TextDecoder().decode(GLib.file_get_contents(source)[1]);
        const balise = texte.match(/<svg\b[^>]*>/)?.[0];
        if (!balise)
            return false;
        const attribut = a => balise.match(new RegExp(`\\s${a}\\s*=\\s*["']([^"']*)["']`))?.[1];
        const longueur = a => /^[\d.]+(px)?$/.test(attribut(a) ?? '') ? parseFloat(attribut(a)) : NaN;
        const [vx, vy, vl, vh] = attribut('viewBox')?.trim().split(/[\s,]+/).map(Number) ??
            [0, 0, longueur('width'), longueur('height')];
        if (![vx, vy, vl, vh].every(Number.isFinite))
            return false;
        const k = vl / largeurRendue;
        const vue = [vx + cadre.x * k, vy + cadre.y * k, cadre.cote * k, cadre.cote * k];
        const nouvelle = balise
            .replace(/\s(width|height|viewBox)\s*=\s*["'][^"']*["']/g, '')
            .replace(/^<svg/, `<svg width="512" height="512" viewBox="${vue.join(' ')}"`);
        GLib.file_set_contents(sortie, texte.replace(balise, () => nouvelle));
        return true;
    }

    // découpe au pixel près, sans rééchantillonner
    _recadrerImage(image, sortie, cadre) {
        const cote = Math.round(cadre.cote);
        const x = Math.round(cadre.x), y = Math.round(cadre.y);
        const toile = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, true, 8, cote, cote);
        toile.fill(0);
        const gauche = Math.max(0, x), haut = Math.max(0, y);
        image.copy_area(gauche, haut,
            Math.min(image.get_width(), x + cote) - gauche,
            Math.min(image.get_height(), y + cote) - haut,
            toile, gauche - x, haut - y);
        toile.savev(sortie, 'png', [], []);
    }

    _restaurer() {
        for (const [icone, {origine, posee}] of this._vues) {
            if (icone.gicon === posee && posee !== origine)
                icone.gicon = origine;
            icone.disconnectObject(this);
        }
        this._vues.clear();
    }

    disable() {
        GLib.source_remove(this._minuteur);
        this._minuteur = null;
        this._theme.disconnectObject(this);
        this._restaurer();
        this._vues = this._recadrees = this._theme = null;
    }
}
