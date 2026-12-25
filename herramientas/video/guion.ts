/** Los tiempos del video. Todo se cuenta en pulsos de la música: 120 por minuto, o sea medio segundo cada uno. */
export const PULSO = 0.5;
export const PULSOS = 50;
export const DURACION = PULSOS * PULSO;
export const CUADROS = 30;

/** Dónde empieza cada escena, en pulsos. */
export const E = { muro: 0, armado: 4, medida: 10, colores: 16, interior: 23, cocina: 30, celular: 36, cierre: 42 } as const;

export const limitar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const tramo = (u: number, a: number, b: number) => limitar((u - a) / (b - a));
export const mezclar = (a: number, b: number, k: number) => a + (b - a) * k;
export const suave = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
export const llegar = (k: number) => 1 - (1 - k) ** 4;
export const partir = (k: number) => k ** 3;

/** Resorte: va de 0 a 1 desde u = 0 (en pulsos) y se pasa apenas antes de quedarse quieto. */
export function resorte(u: number, frecuencia = 1.1, freno = 0.72) {
  if (u <= 0) return 0;
  const w = 2 * Math.PI * frecuencia;
  const wd = w * Math.sqrt(1 - freno * freno);
  return 1 - Math.exp(-freno * w * u) * (Math.cos(wd * u) + ((freno * w) / wd) * Math.sin(wd * u));
}

/** Los cinco colores que pasan, con el pulso en que entra cada uno. */
export const COLORES = [
  { u: 0, color: 'olmo-alpino', acabado: 'negro-mate' },
  { u: 16, color: 'verde-boreal', acabado: 'dorado-cepillado' },
  { u: 18, color: 'terracota-charyn', acabado: 'negro-mate' },
  { u: 20, color: 'nogal-amazonico', acabado: 'negro-mate' },
  { u: 22, color: 'blanco', acabado: 'dorado-cepillado' },
] as const;
/** Cuánto demora el barrido de un color a otro, en pulsos. */
export const BARRIDO = 0.85;

/** Cuándo queda puesta cada pieza del clóset, en pulsos. */
export function llegadaCloset(id: string): number {
  const c = Number(id.match(/^c(\d)/)?.[1] ?? 1) - 1;
  if (/puerta/.test(id)) return 7 + c * 0.5 + (id.endsWith('1') ? 0 : 0.25) - 0.25;
  if (/zocalo|piso/.test(id)) return 5 + c * 0.12;
  if (/lateral-izq/.test(id)) return 5.25 + c * 0.25;
  if (/lateral-der/.test(id)) return 5.37 + c * 0.25;
  if (/fondo/.test(id)) return 5.9 + c * 0.1;
  if (/techo/.test(id)) return 6 + c * 0.1;
  if (/cajon-/.test(id)) return 6.3 + Number(id.slice(-1)) * 0.12;
  return 6.2 + c * 0.12;
}

export function llegadaCocina(id: string, i: number): number {
  if (/refrigerador/.test(id)) return 31.4;
  if (/campana/.test(id)) return 32;
  if (/cocina/.test(id)) return 31.1;
  if (/lavaplatos/.test(id)) return 32.4;
  if (/cubierta/.test(id)) return 31.75;
  const puerta = /puerta/.test(id) ? 0.55 : 0;
  if (/aereo/.test(id)) return 31.35 + puerta + (i % 17) * 0.025;
  return 30.55 + puerta + (i % 17) * 0.025;
}

/** Ancho y alto del clóset en cada pulso, mientras se muestra que se hace a la medida. */
export function medidas(u: number) {
  return {
    ancho: Math.min(300, 240 + 60 * resorte(u - 10.3, 0.75) - 30 * resorte(u - 14.6, 0.75)),
    alto: 240 - 34 * resorte(u - 11.8, 0.75) + 50 * resorte(u - 13.2, 0.75) - 16 * resorte(u - 14.6, 0.75),
  };
}

/** Sonidos: [pulso, qué suena, detalle]. Los lee sonido.py, así nunca se corren de la imagen. */
export type Golpe = [number, string, Record<string, number>?];
export function golpes(): Golpe[] {
  const lista: Golpe[] = [
    [0, 'aire', { largo: 0.7 }],
    [0.35, 'huincha', { largo: 1.1 }],
    [2, 'huincha', { largo: 0.5 }],
    [4, 'aire', { largo: 0.9 }],
  ];
  for (const u of [5, 5.25, 5.5, 5.75, 5.9, 6.2, 6.4]) lista.push([u - 0.25, 'madera', { tono: 150 + ((u * 97) % 70), fuerza: 0.7 }]);
  for (let i = 0; i < 6; i++) lista.push([6.75 + i * 0.25 - 0.2, 'puerta', { fuerza: 0.65 + i * 0.05, lado: (i - 2.5) / 4 }]);
  lista.push([8, 'impacto', {}]);
  for (const u of [10.3, 11.8, 13.2, 14.6]) lista.push([u, 'huincha', { largo: 0.45 }], [u + 0.75, 'tic', { tono: 1900 }]);
  for (const c of COLORES.slice(1)) lista.push([c.u, 'barrido', {}], [c.u + BARRIDO, 'campana', { tono: 1318 }]);
  lista.push([23.4, 'puertas', {}], [24.6, 'led', {}], [26.2, 'cajon', {}]);
  lista.push([29.9, 'aire', { largo: 0.8 }]);
  for (const u of [30.5, 30.7, 30.9, 31.1, 31.4, 31.75, 32, 32.4]) lista.push([u - 0.15, 'madera', { tono: 130 + ((u * 131) % 80), fuerza: 0.6 }]);
  lista.push([32.5, 'led', {}], [35.9, 'aire', { largo: 0.8 }], [36.3, 'impacto', { fuerza: 0.6 }]);
  lista.push([38, 'toque', {}], [38.85, 'aire', { largo: 0.35 }], [40.4, 'toque', {}], [40.5, 'campana', { tono: 1568 }]);
  lista.push([42, 'aire', { largo: 0.7 }]);
  for (let i = 0; i < 4; i++) lista.push([42.5 + i * 0.25, 'madera', { tono: 150 + i * 20, fuerza: 0.7 }]);
  lista.push([44, 'impacto', { fuerza: 0.9 }], [44.75, 'campana', { tono: 1760 }]);
  return lista;
}
