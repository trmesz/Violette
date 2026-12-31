const DEFAULT_TINT = {red: 214, green: 158, blue: 230, alpha: 255};

export let TINT = DEFAULT_TINT;

export function setTint(color) {
    const channel = start => parseInt(color.slice(start, start + 2), 16);
    TINT = color ? {red: channel(1), green: channel(3), blue: channel(5), alpha: 255} : DEFAULT_TINT;
}
