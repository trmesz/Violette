import GdkPixbuf from 'gi://GdkPixbuf';

// couleurs du terminal (palette « Orchis Violette » de Ptyxis)
export const PALETTE = ['#F38BA8', '#FAB387', '#F9E2AF', '#A6E3A1', '#94E2D5', '#89B4FA', '#D69EE6'];
export const ACCENT = '#D69EE6'; // icônes noires, blanches ou grises

// teinte d'une couleur, de 0 à 360 degrés
function teinte(r, g, b) {
    const max = Math.max(r, g, b), ecart = max - Math.min(r, g, b);
    if (!ecart)
        return 0;
    const h = max === r ? (g - b) / ecart : max === g ? 2 + (b - r) / ecart : 4 + (r - g) / ecart;
    return (h * 60 + 360) % 360;
}

const distance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

const hexa = couleur => [1, 3, 5].map(i => parseInt(couleur.slice(i, i + 2), 16));

// couleur du terminal la plus proche de la couleur dominante de l'icône
export function couleurDuFichier(chemin) {
    const image = GdkPixbuf.Pixbuf.new_from_file_at_scale(chemin, 64, 64, true);
    const pixels = image.get_pixels();
    const canaux = image.get_n_channels();
    const cases = new Array(36).fill(0); // poids par tranche de 10 degrés
    let visibles = 0, colores = 0;
    for (let y = 0; y < image.get_height(); y++) {
        for (let x = 0; x < image.get_width(); x++) {
            const i = y * image.get_rowstride() + x * canaux;
            if (canaux === 4 && pixels[i + 3] < 128)
                continue;
            visibles++;
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            const max = Math.max(r, g, b);
            const saturation = max ? (max - Math.min(r, g, b)) / max : 0;
            if (saturation < 0.3 || max < 60)
                continue;
            colores++;
            cases[Math.floor(teinte(r, g, b) / 10) % 36] += saturation * max / 255;
        }
    }
    if (!visibles || colores / visibles < 0.06)
        return ACCENT;
    const voisinage = i => cases[(i + 35) % 36] + cases[i] + cases[(i + 1) % 36];
    let meilleure = 0;
    for (let i = 1; i < 36; i++) {
        if (voisinage(i) > voisinage(meilleure))
            meilleure = i;
    }
    const dominante = meilleure * 10 + 5;
    const ecart = couleur => distance(dominante, teinte(...hexa(couleur)));
    return PALETTE.reduce((a, b) => ecart(b) < ecart(a) ? b : a);
}
