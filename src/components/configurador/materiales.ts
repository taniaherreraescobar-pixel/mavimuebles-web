import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { COLORES } from '../../data/colores';

/** Tamaño en cm que cubre una repetición de las texturas (las UV de cada caja van en cm / TESELA). */
export const TESELA = 80;

type Acabado =
  | { tipo: 'liso'; color: string; aspereza: number }
  | { tipo: 'madera'; base: string; veta: string; aspereza: number }
  | { tipo: 'grano'; base: string; puntos: string[]; aspereza: number };

const MADERAS: Record<string, [string, string]> = {
  'roble-claro': ['#c8a878', '#a4824f'],
  nogal: ['#7a5537', '#553823'],
};

const CUBIERTAS: Record<string, Acabado> = {
  postformada: { tipo: 'grano', base: '#d8d4cc', puntos: ['#c2bdb3', '#e6e2db', '#b2ada3'], aspereza: 0.45 },
  'cuarzo-referencial': { tipo: 'grano', base: '#ecebe7', puntos: ['#d3d0ca', '#c6c3bc', '#f8f7f4'], aspereza: 0.22 },
};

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

const cache = new Map<string, MeshStandardMaterial>();

function material(clave: string, a: Acabado): MeshStandardMaterial {
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ roughness: a.aspereza, metalness: 0 });
  if (a.tipo === 'liso') m.color = new Color(a.color);
  else if (a.tipo === 'madera') m.map = texturaMadera(a.base, a.veta);
  else m.map = texturaGrano(a.base, a.puntos);
  cache.set(clave, m);
  return m;
}

/** Melamina del color elegido (claves de precios.json). */
export function materialMelamina(clave: string): MeshStandardMaterial {
  const madera = MADERAS[clave];
  if (madera) return material(`melamina-${clave}`, { tipo: 'madera', base: madera[0], veta: madera[1], aspereza: 0.55 });
  const hex = COLORES.find((c) => c.clave === clave)?.hex ?? '#f4f4f2';
  return material(`melamina-${clave}`, { tipo: 'liso', color: hex, aspereza: 0.6 });
}

export function materialCubierta(clave: string): MeshStandardMaterial {
  return material(`cubierta-${clave}`, CUBIERTAS[clave] ?? CUBIERTAS.postformada);
}

/** Fondo de trupán blanco y el interior que se ve al abrir. */
export const materialFondo = () => material('fondo', { tipo: 'liso', color: '#e9e8e4', aspereza: 0.8 });

export function materialMetal(): MeshStandardMaterial {
  const guardado = cache.get('metal');
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ color: new Color('#a7acb1'), roughness: 0.32, metalness: 0.85 });
  cache.set('metal', m);
  return m;
}

/** Tiradores de barra: acero (el mismo metal de las barras de colgar) o negro mate. */
export function materialTirador(clave: string): MeshStandardMaterial {
  if (clave !== 'barra-negra') return materialMetal();
  const guardado = cache.get('tirador-negro');
  if (guardado) return guardado;
  const m = new MeshStandardMaterial({ color: new Color('#1d1f22'), roughness: 0.55, metalness: 0.6 });
  cache.set('tirador-negro', m);
  return m;
}

export const materialMuro = () => material('muro', { tipo: 'liso', color: '#dedcd7', aspereza: 0.95 });
export const materialPiso = () => material('piso', { tipo: 'liso', color: '#c9c2b6', aspereza: 0.9 });
