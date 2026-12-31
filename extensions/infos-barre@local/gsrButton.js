import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const APPLICATION = 'com.dec05eba.gpu_screen_recorder';
const PROCESSUS = '^gpu-screen-recorder -w ';
const INTERVALLE = 2;

export const gsrInstalle = () =>
    Shell.AppSystem.get_default().lookup_app(`${APPLICATION}.desktop`) !== null;

const estGsr = fenetre => [
    fenetre.get_sandboxed_app_id(),
    fenetre.get_gtk_application_id(),
    fenetre.get_wm_class(),
].some(nom => /gpu[-_]screen[-_]recorder/i.test(nom ?? ''));

const fenetresGsr = () => global.get_window_actors()
    .map(acteur => acteur.meta_window)
    .filter(estGsr);

const lancer = argv => Gio.Subprocess.new(argv,
    Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);

function lireReglages() {
    const chemin = GLib.build_filenamev([GLib.get_home_dir(), '.var', 'app',
        APPLICATION, 'config', 'gpu-screen-recorder', 'config']);
    const reglages = new Map();
    try {
        const contenu = new TextDecoder().decode(GLib.file_get_contents(chemin)[1]);
        for (const ligne of contenu.split('\n')) {
            const [, cle, valeur] = ligne.match(/^(\S+) (.+)$/) ?? [];
            if (cle)
                reglages.set(cle, [...reglages.get(cle) ?? [], valeur]);
        }
    } catch {}
    return reglages;
}

const ENREGISTREUR = ['flatpak', 'run', '--command=gpu-screen-recorder', APPLICATION];

function commande(appareils = '') {
    const reglages = lireReglages();
    const lire = (cle, defaut) => reglages.get(cle)?.[0] ?? defaut;

    const dossier = lire('record.save_directory',
        GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_VIDEOS) ?? GLib.get_home_dir());
    const format = lire('record.container', 'mp4');
    const extension = {matroska: 'mkv', mpegts: 'ts', hls: 'm3u8'}[format] ?? format;
    const date = GLib.DateTime.new_now_local().format('%Y-%m-%d_%H-%M-%S');
    const fichier = GLib.build_filenamev([dossier, `Video_${date}.${extension}`]);

    let source = lire('main.record_area_option', 'portal');
    if (!/^(screen|(e?DP|HDMI|DVI|VGA|DSI|LVDS)(-[A-Z])?-\d+)$/.test(source))
        source = 'portal';

    const argv = [...ENREGISTREUR,
        '-w', source,
        '-c', format,
        '-k', lire('main.codec', 'auto'),
        '-ac', lire('main.audio_codec', 'opus'),
        '-f', lire('main.fps', '60'),
        '-cursor', lire('main.record_cursor', 'true') === 'true' ? 'yes' : 'no',
        '-restore-portal-session', 'yes',
        '-cr', lire('main.color_range', 'limited'),
        '-encoder', 'gpu',
        '-o', fichier];

    const qualite = lire('main.quality', 'very_high');
    if (['medium', 'high', 'very_high', 'ultra'].includes(qualite))
        argv.push('-q', qualite);
    else
        argv.push('-bm', 'cbr', '-q', lire('main.video_bitrate', '15000'));

    const cadence = lire('main.framerate_mode', 'auto');
    if (cadence !== 'auto')
        argv.push('-fm', cadence);

    if (lire('main.change_video_resolution', 'false') === 'true')
        argv.push('-s', `${lire('main.video_width', '1920')}x${lire('main.video_height', '1080')}`);

    const noms = new Map(appareils.trim().split('\n')
        .map(ligne => ligne.split('|'))
        .filter(([, libelle]) => libelle)
        .map(([nom, libelle]) => [`device:${libelle}`, `device:${nom}`]));
    let pistes = (reglages.get('main.audio_input') ?? []).map(piste => noms.get(piste) ?? piste);
    if (lire('main.record_app_audio_inverted', 'false') === 'true')
        pistes = pistes.map(piste => piste.replace(/^app:/, 'app-inverse:'));
    if (lire('main.merge_audio_tracks', 'true') === 'true' && pistes.length)
        pistes = [pistes.join('|')];
    for (const piste of pistes)
        argv.push('-a', piste);

    return {argv, dossier, fichier};
}

export class BoutonGsr {
    constructor(role) {
        this._annulation = new Gio.Cancellable();
        this._processus = null;
        this._demarrage = false;
        this._detecte = false;
        this._pause = false;

        this._bloc = new PanelMenu.Button(0.5, 'GPU Screen Recorder');
        this._icone = new St.Icon({
            fallback_icon_name: 'media-record-symbolic',
            style_class: 'system-status-icon',
        });
        this._bloc.add_child(this._icone);

        const menu = this._bloc.menu;
        this._basculer = menu.addAction('', () => {
            if (this._enCours)
                this._arreter();
            else
                this._demarrer();
        });
        this._suspendre = menu.addAction('', () => {
            this._signaler('USR2');
            this._pause = !this._pause;
            this._afficher();
        });
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        menu.addAction('Open the videos folder', () => {
            Gio.AppInfo.launch_default_for_uri(
                Gio.File.new_for_path(commande().dossier).get_uri(),
                global.create_app_launch_context(0, -1));
        });
        menu.addAction('Settings…', () => this._ouvrirReglages());

        Main.panel.addToStatusArea(role, this._bloc, 0, 'right');
        this._afficher();

        this._iconesMasquees = new Set();
        this._masquerIcones();
        Main.panel._rightBox.connectObject('child-added', () => this._masquerIcones(), this);

        fenetresGsr().forEach(fenetre => fenetre.hide_from_window_list());
        const masquer = fenetre => {
            if (estGsr(fenetre))
                fenetre.hide_from_window_list();
        };
        global.display.connectObject('window-created', (_d, fenetre) => masquer(fenetre), this);
        global.window_manager.connectObject('map', (_g, acteur) => masquer(acteur.meta_window), this);

        this._verifier();
        this._minuteur = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, INTERVALLE, () => {
            this._verifier();
            return GLib.SOURCE_CONTINUE;
        });
    }

    get _enCours() {
        return this._processus !== null || this._detecte;
    }

    _afficher() {
        if (!this._enCours)
            this._pause = false;
        this._icone.icon_name = !this._enCours ? APPLICATION
            : this._pause ? 'media-playback-pause-symbolic' : 'media-record-symbolic';
        this._icone.style = this._enCours ? 'color: #f38ba8;' : null;
        this._basculer.label.text = this._enCours
            ? 'Stop recording' : 'Start recording';
        this._suspendre.label.text = this._pause ? 'Resume' : 'Pause';
        this._suspendre.visible = this._enCours;
    }

    _demarrer() {
        if (this._demarrage)
            return;
        this._demarrage = true;
        const liste = Gio.Subprocess.new([...ENREGISTREUR, '--list-audio-devices'],
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        liste.communicate_utf8_async(null, this._annulation, (_p, resultat) => {
            let appareils;
            try {
                [, appareils] = liste.communicate_utf8_finish(resultat);
            } catch {
                return;
            }
            this._demarrage = false;
            this._enregistrer(appareils);
        });
    }

    _enregistrer(appareils) {
        const {argv, dossier, fichier} = commande(appareils);
        let processus;
        try {
            GLib.mkdir_with_parents(dossier, 0o755);
            processus = lancer(argv);
        } catch (erreur) {
            Main.notifyError('Recording did not start', erreur.message);
            return;
        }
        this._processus = processus;
        this._afficher();
        processus.wait_async(this._annulation, (_p, resultat) => {
            try {
                processus.wait_finish(resultat);
            } catch {
                return;
            }
            this._processus = null;
            this._detecte = false;
            this._afficher();
            if (processus.get_successful())
                Main.notify('Recording saved', fichier);
            else
                Main.notifyError('Recording failed', 'Check the GPU Screen Recorder settings.');
        });
    }

    _signaler(signal) {
        lancer(['pkill', `-${signal}`, '-f', PROCESSUS]);
    }

    _arreter() {
        this._signaler('INT');
    }

    _verifier() {
        const recherche = lancer(['pgrep', '-f', PROCESSUS]);
        recherche.wait_async(this._annulation, (_p, resultat) => {
            try {
                recherche.wait_finish(resultat);
            } catch {
                return;
            }
            if (this._detecte !== recherche.get_successful()) {
                this._detecte = recherche.get_successful();
                this._afficher();
            }
        });
    }

    _ouvrirReglages() {
        Main.overview.hide();
        const [fenetre] = fenetresGsr();
        if (fenetre)
            Main.activateWindow(fenetre);
        else
            lancer(['flatpak', 'run', APPLICATION]);
    }

    _masquerIcones() {
        for (const [role, icone] of Object.entries(Main.panel.statusArea)) {
            if (!/gpu_screen_recorder/.test(role) || this._iconesMasquees.has(icone))
                continue;
            this._iconesMasquees.add(icone);
            icone.container.hide();
            icone.container.connectObject('notify::visible', boite => {
                if (boite.visible)
                    boite.hide();
            }, this);
            icone.connectObject('destroy', () => this._iconesMasquees.delete(icone), this);
        }
    }

    destroy() {
        this._annulation.cancel();
        GLib.source_remove(this._minuteur);
        global.display.disconnectObject(this);
        global.window_manager.disconnectObject(this);
        Main.panel._rightBox.disconnectObject(this);
        fenetresGsr().forEach(fenetre => fenetre.show_in_window_list());
        for (const icone of this._iconesMasquees) {
            icone.disconnectObject(this);
            icone.container.disconnectObject(this);
            icone.container.visible = icone.visible;
        }
        this._iconesMasquees.clear();
        this._bloc.destroy();
        this._bloc = null;
    }
}
