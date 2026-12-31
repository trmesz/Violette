import GdkPixbuf from 'gi://GdkPixbuf';

const DEFAULT_PALETTE = ['#F38BA8', '#FAB387', '#F9E2AF', '#A6E3A1', '#94E2D5', '#89B4FA', '#D69EE6'];

export let PALETTE = DEFAULT_PALETTE;
export let ACCENT = '#D69EE6';

export function applyPalette({palette, clair}) {
    PALETTE = palette ?? DEFAULT_PALETTE;
    ACCENT = clair ?? DEFAULT_PALETTE[6];
}

function hue(r, g, b) {
    const max = Math.max(r, g, b), chroma = max - Math.min(r, g, b);
    if (!chroma)
        return 0;
    const h = max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
    return (h * 60 + 360) % 360;
}

const distance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

const toRgb = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

export function colorFromFile(path) {
    const image = GdkPixbuf.Pixbuf.new_from_file_at_scale(path, 64, 64, true);
    const pixels = image.get_pixels();
    const channels = image.get_n_channels();
    const hueWeights = new Array(36).fill(0);
    let visible = 0, colored = 0;
    for (let y = 0; y < image.get_height(); y++) {
        for (let x = 0; x < image.get_width(); x++) {
            const i = y * image.get_rowstride() + x * channels;
            if (channels === 4 && pixels[i + 3] < 128)
                continue;
            visible++;
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            const max = Math.max(r, g, b);
            const saturation = max ? (max - Math.min(r, g, b)) / max : 0;
            if (saturation < 0.3 || max < 60)
                continue;
            colored++;
            hueWeights[Math.floor(hue(r, g, b) / 10) % 36] += saturation * max / 255;
        }
    }
    if (!visible || colored / visible < 0.06)
        return ACCENT;
    const neighborhood = i => hueWeights[(i + 35) % 36] + hueWeights[i] + hueWeights[(i + 1) % 36];
    let best = 0;
    for (let i = 1; i < 36; i++) {
        if (neighborhood(i) > neighborhood(best))
            best = i;
    }
    const dominant = best * 10 + 5;
    const gap = color => distance(dominant, hue(...toRgb(color)));
    return PALETTE.reduce((a, b) => gap(b) < gap(a) ? b : a);
}
