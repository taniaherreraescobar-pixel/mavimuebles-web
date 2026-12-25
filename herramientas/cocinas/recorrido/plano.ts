/** El plano de la cocina visto desde arriba, dibujado con las mismas medidas del render. */
import { alPlano, cajas, marco, type Distribucion } from '../distribuciones';

const CELESTE = '#17D4DF';
const GRAFITO = '#333840';

/** Ocupa el rectángulo dado, centrado. `k` va de 0 a 1 mientras se dibuja. */
export function plano(c: CanvasRenderingContext2D, d: Distribucion, x: number, y: number, w: number, h: number, k = 1) {
  const muro = 14;
  const { ancho, fondo } = d.sala;
  // En una cocina de un solo muro basta con mostrar un pedazo del piso.
  const solo = d.tramos.length === 1;
  const largo = solo ? 170 : fondo;
  const e = Math.min(w / (ancho + 2 * muro), h / (largo + 2 * muro));
  const ox = x + (w - (ancho + 2 * muro) * e) / 2 + muro * e;
  const oy = y + (h - (largo + 2 * muro) * e) / 2 + muro * e;
  const p = (px: number, py: number): [number, number] => [ox + px * e, oy + (fondo - py) * e];
  const caja = (x0: number, y0: number, x1: number, y1: number) => {
    const [a, b] = [p(x0, y1), p(x1, y0)];
    return [a[0], a[1], b[0] - a[0], b[1] - a[1]] as const;
  };
  c.save();
  const entra = (i: number, n: number) => Math.min(1, Math.max(0, k * (1 + n * 0.12) - i * 0.12));
  // Muros
  const abajo = fondo - largo;
  c.fillStyle = GRAFITO;
  c.globalAlpha = Math.min(1, k * 3);
  c.fillRect(...caja(-muro, fondo, ancho + muro, fondo + muro));
  c.fillRect(...caja(-muro, abajo, 0, fondo + muro));
  c.fillRect(...caja(ancho, abajo, ancho + muro, fondo + muro));
  // Muebles
  const todas = cajas(d);
  const trazo = Math.max(1.5, 1.6 * e);
  c.lineWidth = trazo;
  c.strokeStyle = GRAFITO;
  const bajos = todas.filter((q) => q.nivel !== 'alto');
  bajos.forEach((q, i) => {
    const a = entra(i, bajos.length);
    if (a <= 0) return;
    c.globalAlpha = a;
    const r = caja(q.x0, q.y0, q.x1, q.y1);
    c.fillStyle = q.nivel === 'torre' ? '#c3c7cc' : '#eceae5';
    c.fillRect(...r);
    c.strokeRect(...r);
  });
  // La cubierta que pasa sobre la esquina
  for (const t of d.tramos) {
    const m = marco(d, t.lugar);
    const fin = t.desde + t.bajos.reduce((s, b) => s + b.ancho, 0);
    for (const [u0, u1] of [[t.desde - Math.max(0, t.cubierta?.izq ?? 0), t.desde], [fin, fin + Math.max(0, t.cubierta?.der ?? 0)]]) {
      if (u1 - u0 < 1) continue;
      const [a, b] = [alPlano(m, u0, 0), alPlano(m, u1, 60)];
      const r = caja(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
      c.globalAlpha = entra(2, 6);
      c.fillStyle = '#eceae5';
      c.fillRect(...r);
      c.strokeRect(...r);
    }
    if (t.barra) {
      const [a, b] = [alPlano(m, t.desde, -t.barra), alPlano(m, fin, 0)];
      const r = caja(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
      c.globalAlpha = entra(3, 6);
      c.fillStyle = '#f7f5f1';
      c.fillRect(...r);
      c.strokeRect(...r);
    }
  }
  // Lavaplatos, encimera y refrigerador
  bajos.forEach((q, i) => {
    c.globalAlpha = entra(i + 2, bajos.length + 2);
    if (c.globalAlpha <= 0) return;
    const [cx, cy] = p((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2);
    const acostado = q.x1 - q.x0 >= q.y1 - q.y0;
    c.fillStyle = GRAFITO;
    if (q.tipo === 'lavaplatos') {
      const [a, b] = acostado ? [48, 32] : [32, 48];
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(cx - (a * e) / 2, cy - (b * e) / 2, a * e, b * e, 6 * e);
      c.fill();
      c.stroke();
    } else if (q.tipo === 'encimera') {
      for (const [dx, dy] of [[-13, -12], [13, -12], [-13, 12], [13, 12]]) {
        c.beginPath();
        c.arc(cx + dx * e, cy + dy * e, 7.5 * e, 0, 7);
        c.stroke();
      }
    } else if (q.tipo === 'refrigerador') {
      const r = caja(q.x0, q.y0, q.x1, q.y1);
      c.beginPath();
      c.moveTo(r[0], r[1]);
      c.lineTo(r[0] + r[2], r[1] + r[3]);
      c.moveTo(r[0] + r[2], r[1]);
      c.lineTo(r[0], r[1] + r[3]);
      c.stroke();
    }
  });
  // Pisos de la barra
  c.globalAlpha = entra(bajos.length, bajos.length + 1);
  for (const [px, py] of d.pisos) {
    const [cx, cy] = p(px, py);
    c.fillStyle = '#d8b48a';
    c.beginPath();
    c.arc(cx, cy, 15 * e, 0, 7);
    c.fill();
    c.stroke();
  }
  // Ventanas: lo que cambia de una casa a otra, en celeste.
  const abre = Math.min(1, Math.max(0, (k - 0.35) / 0.65));
  if (abre > 0) {
    c.globalAlpha = 1;
    for (const v of d.ventanas) {
      const m = marco(d, v.muro);
      const medio = v.desde + v.ancho / 2;
      const [a, b] = [alPlano(m, medio - (v.ancho / 2) * abre, -muro - 3), alPlano(m, medio + (v.ancho / 2) * abre, 3)];
      const r = caja(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
      c.fillStyle = CELESTE;
      c.fillRect(...r);
    }
  }
  c.restore();
}

/** Lo que mide el espacio, como se le diría a un cliente. */
export function espacio(d: Distribucion): string {
  const m = (cm: number) => (cm / 100).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  return d.tramos.length === 1 ? `Muro de ${m(d.sala.ancho)} m` : `${m(d.sala.ancho)} × ${m(d.sala.fondo)} m`;
}
