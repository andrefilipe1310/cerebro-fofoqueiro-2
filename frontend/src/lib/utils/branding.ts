// @path frontend/src/lib/utils/branding.ts
// @owner frontend
// @responsibility Aplica a cor da marca do revendedor nas telas
// @see docs/MULTI_TENANCY.md#white-label

export const DEFAULT_COLOR = '#08638F';

const PRIMARY = /--primary:\s*(#[0-9a-f]{6}|\d{1,3}(?:\.\d+)?\s+\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%)/i;

function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

function hslToHex([h, s, l]: [number, number, number]): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

const round = (hsl: [number, number, number]) => `${hsl[0].toFixed(1)} ${hsl[1].toFixed(1)}% ${hsl[2].toFixed(1)}%`;

export const cssFromColor = (hex: string) => `:root { --primary: ${round(hexToHsl(hex))}; }`;

/** Só a cor principal é lida: o resto de um CSS livre poderia quebrar ou esconder partes da tela. */
export function colorFromCss(css: string | null | undefined): string | null {
  const value = css?.match(PRIMARY)?.[1];
  if (!value) return null;
  if (value.startsWith('#')) return value.toUpperCase();
  const [h, s, l] = value.split(/\s+/).map(parseFloat);
  return hslToHex([h, s, l]);
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const onTop = (hex: string) => (luminance(hex) > 0.25 ? '207 60% 7%' : '0 0% 100%');

/** Vale para os dois modos: a mesma cor é clareada ou escurecida quando sumiria no fundo. */
export function applyColor(hex: string | null) {
  document.getElementById('marca')?.remove();
  if (!hex) return;
  const [h, s, l] = hexToHsl(hex);
  const night: [number, number, number] = [h, s, Math.max(l, 40)];
  const style = document.createElement('style');
  style.id = 'marca';
  style.textContent = `
    :root, .light { --primary: ${round([h, s, l])}; --primary-foreground: ${onTop(hex)}; --primary-text: ${round([h, s, Math.min(l, 32)])}; }
    .dark { --primary: ${round(night)}; --primary-foreground: ${onTop(hslToHex(night))}; --primary-text: ${round([h, s, Math.max(l, 66)])}; }`;
  document.head.append(style);
}
