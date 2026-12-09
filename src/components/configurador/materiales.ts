import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import {
  ACABADOS_TIRADOR,
  CUBIERTA_POR_DEFECTO,
  type Cubierta,
  DISENOS_CUBIERTA,
  LINEAS_CUBIERTA,
  melamina,
  oscurecer,
  TIRADOR_POR_DEFECTO,
  TONO_NEUTRO,
} from '../../lib/materiales';

/** Tamaño en cm que cubre una repetición de las texturas (las UV de cada caja van en cm / TESELA). */
export const TESELA = 80;

export type Acabado =
  | { tipo: 'liso'; color: string; aspereza: number }
  | { tipo: 'madera'; base: string; veta: string; aspereza: number }
  | { tipo: 'grano'; base: string; puntos: string[]; aspereza: number }
  | { tipo: 'vetas'; base: string; veta: string; aspereza: number };

/** Aclara un color: lo mezcla con blanco en la proporción indicada. */
function aclarar(hex: string, cuanto: number): string {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (255 - v) * cuanto)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${canal(1)}${canal(3)}${canal(5)}`;
}

/** Luminosidad aproximada (0 negro, 1 blanco), para elegir vetas claras sobre fondos oscuros. */
function luz(hex: string): number {
  const c = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
  return 0.2126 * c(1) + 0.7152 * c(3) + 0.0722 * c(5);
}

const granoDe = (hex: string, aspereza: number): Acabado => ({
  tipo: 'grano',
  base: hex,
  puntos: [oscurecer(hex, 0.12), aclarar(hex, 0.12), oscurecer(hex, 0.2)],
  aspereza,
});

/** Cómo se ve una melamina en el 3D. Sin muestra pública (hex null) se usa el tono neutro. */
export function acabadoMelamina(clave: string): Acabado {
  const m = melamina(clave);
  if (!m?.hex) return { tipo: 'liso', color: TONO_NEUTRO, aspereza: 0.6 };
  if (m.familia === 'madera') return { tipo: 'madera', base: m.hex, veta: oscurecer(m.hex, 0.18), aspereza: 0.55 };
  if (m.familia === 'diseno') return granoDe(m.hex, 0.6);
  return { tipo: 'liso', color: m.hex, aspereza: 0.6 };
}

/** Cómo se ve una cubierta en el 3D: el cuarzo brilla más que el Fintop. */
export function acabadoCubierta(c: Cubierta): Acabado {
  const d = DISENOS_CUBIERTA.find((x) => x.clave === c.diseno);
  if (!d) return acabadoCubierta(CUBIERTA_POR_DEFECTO);
  const cuarzo = LINEAS_CUBIERTA.find((l) => l.clave === c.linea)?.material === 'cuarzo';
  const aspereza = cuarzo ? 0.22 : 0.45;
  if (d.vetas) {
    const veta = luz(d.hex) < 0.35 ? aclarar(d.hex, 0.55) : oscurecer(d.hex, 0.3);
    return { tipo: 'vetas', base: d.hex, veta, aspereza };
  }
  if (d.aspecto === 'madera') return { tipo: 'madera', base: d.hex, veta: oscurecer(d.hex, 0.18), aspereza };
  if (d.aspecto === 'liso') return { tipo: 'liso', color: d.hex, aspereza };
  return granoDe(d.hex, aspereza);
}

// Generador repetible: las texturas salen iguales cada vez.
function azar(semilla: number) {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function lienzo(ancho: number, alto: number) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return { c, x: c.getContext('2d')! };
}

function textura(c: HTMLCanvasElement): Texture {
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Veta vertical, como la del visor de la propuesta de cocina. */
function texturaMadera(base: string, veta: string): Texture {
  const rnd = azar(11);
  const { c, x } = lienzo(512, 512);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = veta;
  for (let i = 0; i < 260; i++) {
    const u = rnd() * 512;
    const fase = rnd() * 6.3;
    const amplitud = 2 + rnd() * 6;
    const frecuencia = (2 * Math.PI * (1 + Math.floor(rnd() * 3))) / 512;
    x.globalAlpha = 0.05 + rnd() * 0.16;
    x.lineWidth = 0.5 + rnd() * 2.2;
    x.beginPath();
    for (let v = 0; v <= 512; v += 16) {
      const xx = u + Math.sin(v * frecuencia + fase) * amplitud;
      if (v === 0) x.moveTo(xx, v);
      else x.lineTo(xx, v);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
  return textura(c);
}

function texturaGrano(base: string, puntos: string[]): Texture {
  const rnd = azar(29);
  const { c, x } = lienzo(512, 512);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    x.fillStyle = puntos[i % puntos.length];
    x.globalAlpha = 0.3 + rnd() * 0.6;
    x.beginPath();
    x.arc(rnd() * 512, rnd() * 512, 0.4 + rnd() * 1.3, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  return textura(c);
}

/**
 * Mármol: unas pocas vetas largas y suaves. Cada veta se dibuja también desplazada un lado de la
 * imagen hacia cada dirección, para que la textura se repita sin cortes.
 */
function texturaVetas(base: string, veta: string): Texture {
  const rnd = azar(47);
  const { c, x } = lienzo(512, 512);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = veta;
  x.lineCap = x.lineJoin = 'round';
  const cuantas = 6 + Math.floor(rnd() * 5);
  for (let i = 0; i < cuantas; i++) {
    const puntos: [number, number][] = [];
    let px = rnd() * 512;
    let py = rnd() * 512;
    let angulo = 0.35 + rnd() * 0.6;
    const largo = 320 + rnd() * 380;
    for (let recorrido = 0; recorrido <= largo; recorrido += 14) {
      puntos.push([px, py]);
      angulo += (rnd() - 0.5) * 0.35;
      px += Math.cos(angulo) * 14;
      py += Math.sin(angulo) * 14;
    }
    const fuerza = 0.5 + rnd() * 0.5;
    // De ancha y tenue a fina y marcada: así la veta queda con bordes suaves.
    for (const [ancho, alfa] of [
      [9, 0.05],
      [4, 0.12],
      [1.4, 0.38],
    ]) {
      x.lineWidth = ancho * (0.6 + rnd() * 0.6);
      x.globalAlpha = alfa * fuerza;
      for (const dx of [-512, 0, 512]) {
        for (const dy of [-512, 0, 512]) {
          x.beginPath();
          puntos.forEach(([a, b], k) => (k ? x.lineTo(a + dx, b + dy) : x.moveTo(a + dx, b + dy)));
          x.stroke();
        }
      }
    }
  }
  x.globalAlpha = 1;
  return textura(c);
}

const cache = new Map<string, MeshStandardMaterial>();

function material(clave: string, a: Acabado): MeshStandardMaterial {
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ roughness: a.aspereza, metalness: 0 });
  if (a.tipo === 'liso') m.color = new Color(a.color);
  else if (a.tipo === 'madera') m.map = texturaMadera(a.base, a.veta);
  else if (a.tipo === 'vetas') m.map = texturaVetas(a.base, a.veta);
  else m.map = texturaGrano(a.base, a.puntos);
  cache.set(clave, m);
  return m;
}

/** Melamina del color elegido (claves de melaminas.json). */
export const materialMelamina = (clave: string) => material(`melamina-${clave}`, acabadoMelamina(clave));

export const materialCubierta = (c: Cubierta) => material(`cubierta-${c.linea}-${c.diseno}`, acabadoCubierta(c));

/** Fondo de trupán blanco y el interior que se ve al abrir. */
export const materialFondo = () => material('fondo', { tipo: 'liso', color: '#e9e8e4', aspereza: 0.8 });

export function materialMetal(): MeshStandardMaterial {
  const guardado = cache.get('metal');
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ color: new Color('#a7acb1'), roughness: 0.32, metalness: 0.85 });
  cache.set('metal', m);
  return m;
}

/** Tirador en el color, el brillo metálico y la aspereza de su terminación. */
export function materialTirador(acabado: string): MeshStandardMaterial {
  const a =
    ACABADOS_TIRADOR.find((x) => x.clave === acabado) ??
    ACABADOS_TIRADOR.find((x) => x.clave === TIRADOR_POR_DEFECTO.acabado)!;
  const clave = `tirador-${a.clave}`;
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ color: new Color(a.hex), roughness: a.aspereza, metalness: a.metal });
  cache.set(clave, m);
  return m;
}

/** El fondo oscuro de una gola o de un tirador embutido. */
export const materialRanura = () => material('ranura', { tipo: 'liso', color: '#18191b', aspereza: 0.9 });

export const materialMuro = () => material('muro', { tipo: 'liso', color: '#dedcd7', aspereza: 0.95 });
export const materialPiso = () => material('piso', { tipo: 'liso', color: '#c9c2b6', aspereza: 0.9 });
