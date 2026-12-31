import Gio from 'gi://Gio';
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import St from 'gi://St';

const ROUND_TARGET = 1.0;
const SQUARE_TARGET = 0.92;
const MIN_SCALE = 0.9;
const MAX_SCALE = 1.35;
const IGNORED_PREFIXES = ['user-trash'];

export class IconSizing {
    constructor() {
        this._directory = GLib.build_filenamev([GLib.get_user_cache_dir(), 'dock-icon-size']);
        GLib.mkdir_with_parents(this._directory, 0o700);
        this._theme = new St.IconTheme();
        this._cropped = new Map();
        this._applied = new Map();
        this._theme.connectObject('changed', () => {
            this._cropped.clear();
            this._restore();
        }, this);
    }

    icon(image) {
        if (image.icon instanceof St.Icon)
            this._adjust(image.icon);
    }

    _adjust(icon) {
        const gicon = icon.gicon;
        const known = this._applied.get(icon);
        if (!gicon || known?.replacement === gicon)
            return;
        if (!known)
            icon.connectObject('destroy', () => this._applied.delete(icon), this);

        const replacement = this._crop(gicon) ?? gicon;
        this._applied.set(icon, {original: gicon, replacement});
        if (replacement !== gicon)
            icon.gicon = replacement;
    }

    _crop(gicon) {
        const names = gicon instanceof Gio.ThemedIcon ? gicon.get_names() : [];
        const name = names[0] ?? '';
        if (name.endsWith('-symbolic') || IGNORED_PREFIXES.some(prefix => name.startsWith(prefix)))
            return null;
        try {
            const source = gicon instanceof Gio.FileIcon
                ? gicon.get_file().get_path()
                : this._theme.lookup_by_gicon(gicon, 512, 0)?.get_filename();
            if (!source || source.endsWith('-symbolic.svg'))
                return null;
            if (!this._cropped.has(source))
                this._cropped.set(source, this._build(source));
            return this._cropped.get(source);
        } catch (e) {
            console.warn(`Violette, sizing: ${e.message}`);
            return null;
        }
    }

    _build(source) {
        const svg = source.endsWith('.svg');
        const image = svg
            ? GdkPixbuf.Pixbuf.new_from_file_at_scale(source, 256, 256, true)
            : GdkPixbuf.Pixbuf.new_from_file(source);
        const frame = this._measure(image);
        if (!frame)
            return null;
        const modified = Gio.File.new_for_path(source)
            .query_info('time::modified', Gio.FileQueryInfoFlags.NONE, null)
            .get_modification_date_time().to_unix();
        const key = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5,
            `${source} ${modified} ${ROUND_TARGET} ${SQUARE_TARGET}`, -1);
        const output = GLib.build_filenamev([this._directory, `${key}.${svg ? 'svg' : 'png'}`]);
        if (svg) {
            if (!this._cropSvg(source, output, image.get_width(), frame))
                return null;
        } else {
            this._cropBitmap(image, output, frame);
        }
        return new Gio.FileIcon({file: Gio.File.new_for_path(output)});
    }

    _measure(image) {
        if (!image.get_has_alpha())
            return null;
        const pixels = image.get_pixels();
        const stride = image.get_rowstride();
        const imageWidth = image.get_width(), imageHeight = image.get_height();
        let x0 = imageWidth, y0 = imageHeight, x1 = -1, y1 = -1, opaque = 0;
        for (let y = 0; y < imageHeight; y++) {
            for (let x = 0; x < imageWidth; x++) {
                if (pixels[y * stride + x * 4 + 3] <= 40)
                    continue;
                x0 = Math.min(x0, x);
                y0 = Math.min(y0, y);
                x1 = Math.max(x1, x);
                y1 = Math.max(y1, y);
                opaque++;
            }
        }
        if (x1 < 0)
            return null;
        const width = x1 - x0 + 1, height = y1 - y0 + 1;
        const target = opaque / (width * height) > 0.88 ? SQUARE_TARGET : ROUND_TARGET;
        const full = Math.max(imageWidth, imageHeight);
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE,
            target * full / Math.max(width, height)));
        if (Math.abs(scale - 1) < 0.02)
            return null;
        const side = full / scale;
        return {x: (x0 + x1 + 1 - side) / 2, y: (y0 + y1 + 1 - side) / 2, side};
    }

    _cropSvg(source, output, renderedWidth, frame) {
        const content = new TextDecoder().decode(GLib.file_get_contents(source)[1]);
        const tag = content.match(/<svg\b[^>]*>/)?.[0];
        if (!tag)
            return false;
        const attribute = a => tag.match(new RegExp(`\\s${a}\\s*=\\s*["']([^"']*)["']`))?.[1];
        const length = a => /^[\d.]+(px)?$/.test(attribute(a) ?? '') ? parseFloat(attribute(a)) : NaN;
        const [vx, vy, vw, vh] = attribute('viewBox')?.trim().split(/[\s,]+/).map(Number) ??
            [0, 0, length('width'), length('height')];
        if (![vx, vy, vw, vh].every(Number.isFinite))
            return false;
        const k = vw / renderedWidth;
        const viewBox = [vx + frame.x * k, vy + frame.y * k, frame.side * k, frame.side * k];
        const croppedTag = tag
            .replace(/\s(width|height|viewBox)\s*=\s*["'][^"']*["']/g, '')
            .replace(/^<svg/, `<svg width="512" height="512" viewBox="${viewBox.join(' ')}"`);
        GLib.file_set_contents(output, content.replace(tag, () => croppedTag));
        return true;
    }

    _cropBitmap(image, output, frame) {
        const side = Math.round(frame.side);
        const x = Math.round(frame.x), y = Math.round(frame.y);
        const canvas = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, true, 8, side, side);
        canvas.fill(0);
        const left = Math.max(0, x), top = Math.max(0, y);
        image.copy_area(left, top,
            Math.min(image.get_width(), x + side) - left,
            Math.min(image.get_height(), y + side) - top,
            canvas, left - x, top - y);
        canvas.savev(output, 'png', [], []);
    }

    _restore() {
        for (const [icon, {original, replacement}] of this._applied) {
            if (icon.gicon === replacement && replacement !== original)
                icon.gicon = original;
            icon.disconnectObject(this);
        }
        this._applied.clear();
    }

    destroy() {
        this._theme.disconnectObject(this);
        this._restore();
        this._applied = this._cropped = this._theme = null;
    }
}
