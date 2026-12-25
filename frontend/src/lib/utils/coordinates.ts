// @path frontend/src/lib/utils/coordinates.ts
// @owner frontend
// @responsibility Lê coordenadas de um texto: "-23.56, -46.65" ou um link do Google Maps

const NUMBER = '(-?\\d{1,3}(?:\\.\\d+)?)';
const FORMATS = [
  new RegExp(`!3d${NUMBER}!4d${NUMBER}`), // o marcador do link, mais preciso que o centro do mapa
  new RegExp(`@${NUMBER},${NUMBER}`),
  new RegExp(`[?&](?:q|ll|query)=${NUMBER}(?:,|%2C)${NUMBER}`),
  new RegExp(`^${NUMBER}[,;\\s]+${NUMBER}$`),
];

export function parseCoordinates(text: string): { lat: number; lng: number } | null {
  for (const format of FORMATS) {
    const match = text.trim().match(format);
    if (!match) continue;
    const [lat, lng] = [Number(match[1]), Number(match[2])];
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}
