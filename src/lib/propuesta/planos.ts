/**
 * Planta y alzados de una propuesta, como SVG, a partir de su JSON (medidas en cm).
 * Cada dibujo se genera en dos modos: con los muebles propuestos o con el recinto vacío.
 */
import type { Cota, Elemento, Muro, Propuesta, TipoElemento } from './datos';

export type Modo = 'propuesta' | 'vacio';
type Tramo = [number, number, number, number];

const n = (v: number) => Math.round(v * 100) / 100;
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const CLASE: Record<TipoElemento, string> = {
  refrigerador: 'refrigerador',
  base: 'mueble',
  aereo: 'mueble',
  cubierta: 'cubierta',
  artefacto: 'artefacto',
  'artefacto-claro': 'artefacto-claro',
  lavaplatos: 'lavaplatos',
  trasera: 'trasera',
};

const linea = (x1: number, y1: number, x2: number, y2: number, clase = 'fina', grosor?: number) =>
  `<line class="${clase}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"${grosor ? ` stroke-width="${grosor}"` : ''}/>`;

const texto = (t: string, x: number, y: number, clase: string, inicio = false) =>
  `<text class="${clase}" x="${n(x)}" y="${n(y)}"${inicio ? '' : ' text-anchor="middle"'}>${esc(t)}</text>`;

/** Cota en px: línea, dos tics y el texto (girado si la cota es vertical). */
function cota(x1: number, y1: number, x2: number, y2: number, t: string | number): string {
  const mx = n((x1 + x2) / 2);
  const my = n((y1 + y2) / 2);
  const vertical = Math.abs(x2 - x1) < 0.5;
  const tic = (x: number, y: number) => linea(x - 4, y + 4, x + 4, y - 4, 'tic');
  const giro = vertical ? ` transform="rotate(-90 ${mx} ${my})"` : '';
  return `<g class="cota">${linea(x1, y1, x2, y2, 'linea-cota')}${tic(x1, y1)}${tic(x2, y2)}<text x="${mx}" y="${my}" dy="-5" text-anchor="middle"${giro}>${esc(String(t))}</text></g>`;
}

const visible = (e: Elemento, modo: Modo) => Boolean(e.siempre) || modo === 'propuesta';
const cotasDe = (lista: Cota[] | undefined, modo: Modo) => (lista ?? []).filter((c) => !c.propuesta || modo === 'propuesta');

/** Tramos de muro llenos, sin el vano: [desde, hasta, abajo, arriba]. */
function tramosMuro(p: Propuesta, w: Muro): Tramo[] {
  const largo = p.muros[w].largo;
  const alto = p.recinto.alto;
  const v = p.vanos[w];
  if (!v) return [[0, largo, 0, alto]];
  const tramos: Tramo[] = [
    [0, v.desde, 0, alto],
    [v.hasta, largo, 0, alto],
  ];
  if (v.abajo > 0) tramos.push([v.desde, v.hasta, 0, v.abajo]);
  if (v.arriba < alto) tramos.push([v.desde, v.hasta, v.arriba, alto]);
  return tramos.filter((t) => t[1] > t[0]);
}

/** Un tramo de muro en coordenadas de planta (x, y), con el espesor del muro hacia afuera. */
function cajaMuro(p: Propuesta, w: Muro, desde: number, hasta: number) {
  const { ancho, largo, muro: t } = p.recinto;
  const largoMuro = p.muros[w].largo;
  if (w === 'A' || w === 'B') {
    const y: [number, number] = [desde === 0 ? -t : desde, hasta === largoMuro ? largoMuro + t : hasta];
    return w === 'A' ? { x: [-t, 0] as [number, number], y } : { x: [ancho, ancho + t] as [number, number], y };
  }
  return w === 'C' ? { x: [desde, hasta] as [number, number], y: [largo, largo + t] as [number, number] } : { x: [desde, hasta] as [number, number], y: [-t, 0] as [number, number] };
}

const MUROS: Muro[] = ['A', 'B', 'C', 'D'];

export function planta(p: Propuesta, modo: Modo): string {
  const s = 2;
  const OX = 96;
  const OY = 250;
  const { ancho: W, largo: L, muro: T } = p.recinto;
  const P = (x: number, y: number): [number, number] => [OX + x * s, OY + (L - y) * s];
  const rc = (x0: number, x1: number, y0: number, y1: number, clase: string) => {
    const [a, b] = P(x0, y1);
    return `<rect class="${clase}" x="${n(a)}" y="${n(b)}" width="${n((x1 - x0) * s)}" height="${n((y1 - y0) * s)}"/>`;
  };
  const conMuebles = modo === 'propuesta';
  const nombre = conMuebles ? 'con los muebles propuestos' : 'del recinto vacío';
  let o = `<svg class="plano" viewBox="0 0 ${OX * 2 + W * s} ${OY + (L + 10) * s + 110}" role="img" aria-label="Planta acotada ${nombre}">`;

  o += rc(0, W, 0, L, 'piso');
  for (let x = 25; x < W; x += 25) o += linea(...P(x, L), ...P(x, 0), 'grilla');
  for (let y = 25; y < L; y += 25) o += linea(...P(0, y), ...P(W, y), 'grilla');

  for (const e of p.elementos) {
    if (!visible(e, modo)) continue;
    if (e.tipo === 'refrigerador') {
      o += rc(e.x[0], e.x[1], e.y[0], e.y[1], 'refrigerador');
      o += linea(...P(e.x[0], e.y[1]), ...P(e.x[1], e.y[0]), 'refrigerador-x');
      o += linea(...P(e.x[1], e.y[1]), ...P(e.x[0], e.y[0]), 'refrigerador-x');
    } else if ((e.tipo === 'cubierta' || e.tipo === 'lavaplatos') && e.z[0] < 100) {
      o += rc(e.x[0], e.x[1], e.y[0], e.y[1], CLASE[e.tipo]);
    }
  }

  if (conMuebles) {
    for (const e of p.elementos.filter((e) => e.enPlanta)) o += rc(e.x[0], e.x[1], e.y[0], e.y[1], CLASE[e.tipo]);
    for (const [x, y, r, tono] of p.planta.circulos) {
      const [a, b] = P(x, y);
      o += `<circle class="circulo-${tono}" cx="${n(a)}" cy="${n(b)}" r="${r}"/>`;
    }
    for (const e of p.elementos.filter((e) => e.tipo === 'aereo' || e.proyeccion)) o += rc(e.x[0], e.x[1], e.y[0], e.y[1], 'proyeccion');
    for (const [id, x, y] of p.planta.etiquetas) {
      const [a, b] = P(x, y);
      o += `<rect class="etiqueta" x="${n(a - 15)}" y="${n(b - 9)}" width="30" height="18" rx="9"/>${texto(id, a, b + 4, 'normal fuerte')}`;
    }
  }

  for (const w of MUROS) {
    for (const [desde, hasta, abajo] of tramosMuro(p, w)) {
      if (abajo !== 0) continue;
      const c = cajaMuro(p, w, desde, hasta);
      o += rc(c.x[0], c.x[1], c.y[0], c.y[1], 'muro-corte');
    }
  }

  for (const w of MUROS) {
    const v = p.vanos[w];
    if (!v) continue;
    if (v.tipo === 'ventana') {
      const c = cajaMuro(p, w, v.desde, v.hasta);
      o += rc(c.x[0], c.x[1], c.y[0], c.y[1], 'ventana');
      const mx = (c.x[0] + c.x[1]) / 2;
      const my = (c.y[0] + c.y[1]) / 2;
      o += w === 'A' || w === 'B' ? linea(...P(mx, c.y[1]), ...P(mx, c.y[0])) : linea(...P(c.x[0], my), ...P(c.x[1], my));
    }
    // Hoja y giro de las puertas que abren hacia afuera (muros C y D).
    if (v.tipo === 'puerta' && v.abre === 'afuera' && (w === 'C' || w === 'D')) {
      const hoja = v.hasta - v.desde;
      const borde = w === 'C' ? L + T : -T;
      const punta = w === 'C' ? borde + hoja : borde - hoja;
      const [hx, hy] = P(v.desde, borde);
      const [px, py] = P(v.desde, punta);
      const [ex, ey] = P(v.hasta, borde);
      o += linea(hx, hy, px, py, 'fina', 2);
      o += `<path class="giro" d="M${n(ex)} ${n(ey)} A ${n(hoja * s)} ${n(hoja * s)} 0 0 ${w === 'C' ? 0 : 1} ${n(px)} ${n(py)}"/>`;
    }
  }

  const claseTexto = { titulo: 'titulo', suave: 'suave', normal: 'normal', refrigerador: 'rotulo-refrigerador' } as const;
  for (const t of p.planta.textos) {
    if (t.propuesta && !conMuebles) continue;
    const [a, b] = P(t.x, t.y);
    o += texto(t.texto, a, b, claseTexto[t.clase ?? 'normal'], Boolean(t.inicio));
  }
  for (const [letra, x, y] of p.planta.letras) {
    const [a, b] = P(x, y);
    o += `<circle class="etiqueta" cx="${n(a)}" cy="${n(b)}" r="11"/>${texto(letra, a, b + 4, 'normal fuerte')}`;
  }
  for (const c of cotasDe(p.planta.cotas, modo)) o += cota(...P(...c.de), ...P(...c.a), c.texto);
  return `${o}</svg>`;
}

export function alzado(p: Propuesta, w: Muro, modo: Modo): string {
  const s = 1.6;
  const M = 88;
  const ARRIBA = 24;
  const { ancho: W, largo: L, alto: H } = p.recinto;
  const largo = p.muros[w].largo;
  const E = (h: number, z: number): [number, number] => [M + h * s, ARRIBA + (H - z) * s];
  const rc = (h0: number, h1: number, z0: number, z1: number, clase: string) => {
    const [a, b] = E(h0, z1);
    return `<rect class="${clase}" x="${n(a)}" y="${n(b)}" width="${n((h1 - h0) * s)}" height="${n((z1 - z0) * s)}"/>`;
  };
  // Cada muro se mira desde adentro del recinto: B y D quedan invertidos respecto de la planta.
  const tramo: (e: Elemento) => [number, number] = {
    A: (e: Elemento) => e.y,
    B: (e: Elemento): [number, number] => [L - e.y[1], L - e.y[0]],
    C: (e: Elemento) => e.x,
    D: (e: Elemento): [number, number] => [W - e.x[1], W - e.x[0]],
  }[w];
  const toca = {
    A: (e: Elemento) => e.x[0] <= 0.5,
    B: (e: Elemento) => e.x[1] >= W - 0.5,
    C: (e: Elemento) => e.y[1] >= L - 0.5,
    D: (e: Elemento) => e.y[0] <= 0.5,
  }[w];
  const L2 = (h1: number, z1: number, h2: number, z2: number, grosor?: number) => linea(...E(h1, z1), ...E(h2, z2), 'fina', grosor);

  let o = `<svg class="plano" viewBox="0 0 ${M * 2 + largo * s} ${ARRIBA + H * s + 78}" role="img" aria-label="Alzado del ${esc(p.muros[w].nombre)}">`;
  o += rc(0, largo, 0, H, 'muro');
  for (let z = 30; z < H; z += 30) o += linea(...E(0, z), ...E(largo, z), 'grilla');

  const v = p.vanos[w];
  let hueco: [number, number] | null = null;
  if (v) {
    hueco = w === 'B' || w === 'D' ? [largo - v.hasta, largo - v.desde] : [v.desde, v.hasta];
    o += rc(hueco[0], hueco[1], v.abajo, v.arriba, v.tipo === 'ventana' ? 'ventana' : 'hueco');
    if (v.tipo === 'ventana') o += L2(hueco[0], v.arriba, hueco[1], v.abajo) + L2(hueco[1], v.arriba, hueco[0], v.abajo);
    o += texto(v.nombre, ...E((hueco[0] + hueco[1]) / 2, v.tipo === 'ventana' ? v.arriba + 6 : v.arriba - 14), 'suave');
  }

  for (const e of p.elementos) {
    if (!visible(e, modo) || !(toca(e) || e.mostrarEn?.includes(w))) continue;
    const [h0, h1] = tramo(e);
    o += rc(h0, h1, e.z[0], e.z[1], CLASE[e.tipo]);
    if (w === 'A' || w === 'B') {
      const base = e.tipo === 'base';
      const zb = base ? 10 : e.z[0];
      const zt = e.z[1];
      const m = (h0 + h1) / 2;
      const tz = base ? [zt - 17, zt - 7] : [zb + 3, zb + 13];
      if (base && toca(e)) o += L2(h0, 10, h1, 10);
      if (e.frente === 'puerta') {
        const hx = e.tirador === 'izq' ? h0 + 4 : h1 - 4;
        o += L2(hx, tz[0], hx, tz[1], 2);
      }
      if (e.frente === 'puertas2') o += L2(m, zb, m, zt) + L2(m - 4, tz[0], m - 4, tz[1], 2) + L2(m + 4, tz[0], m + 4, tz[1], 2);
      if (e.frente === 'cajones3') {
        const paso = (zt - zb) / 3;
        for (let i = 1; i < 3; i++) o += L2(h0, zb + paso * i, h1, zb + paso * i);
        for (let i = 0; i < 3; i++) o += L2(m - 8, zb + paso * (i + 1) - 7, m + 8, zb + paso * (i + 1) - 7, 2);
      }
      if (e.frente === 'abatible') o += L2(m - 8, zb + 4, m + 8, zb + 4, 2);
    }
    if (e.id && e.tipo !== 'artefacto') o += texto(e.rotulo ?? e.id, ...E((h0 + h1) / 2, (e.z[0] + e.z[1]) / 2 - 2.5), 'normal fuerte');
  }
  o += rc(0, largo, 0, H, 'muro-borde');

  const y0 = E(0, 0)[1];
  const yTramos = y0 + 24;
  const yTotal = y0 + 50;
  if (hueco) {
    const marcas = [0, hueco[0], hueco[1], largo];
    for (let i = 0; i < 3; i++) {
      if (marcas[i + 1] - marcas[i] > 0) o += cota(E(marcas[i], 0)[0], yTramos, E(marcas[i + 1], 0)[0], yTramos, Math.round(marcas[i + 1] - marcas[i]));
    }
  }
  o += cota(E(0, 0)[0], yTotal, E(largo, 0)[0], yTotal, largo);
  o += cota(M - 22, E(0, 0)[1], M - 22, E(0, H)[1], H);
  if (v && hueco) {
    const x = E(hueco[1], 0)[0] + 14;
    const alturas = v.tipo === 'ventana' ? [0, v.abajo, v.arriba, H] : [0, v.arriba];
    for (let i = 0; i < alturas.length - 1; i++) o += cota(x, E(0, alturas[i])[1], x, E(0, alturas[i + 1])[1], alturas[i + 1] - alturas[i]);
  }
  for (const c of cotasDe(p.alzados[w]?.cotas, modo)) o += cota(...E(...c.de), ...E(...c.a), c.texto);
  return `${o}</svg>`;
}
