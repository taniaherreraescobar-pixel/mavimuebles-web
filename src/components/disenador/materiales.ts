import { Color, MeshStandardMaterial, type Texture } from 'three';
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
import type { Nivel } from './visor/calidad';
import type { Mascara } from './visor/mascaras';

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

/** Lo que los materiales necesitan del visor: los dibujos de veta y piedra, y el reflejo de la pieza. */
export type Taller = { mascaras: Record<Mascara, Texture>; ambiente: Texture; nivel: Nivel };

let taller: Taller | null = null;
const cache = new Map<string, MeshStandardMaterial>();

/** Se llama una vez al abrir el visor, antes de pedir materiales. */
export function prepararMateriales(t: Taller) {
  taller = t;
  for (const m of cache.values()) m.dispose();
  cache.clear();
}

function guardar(clave: string, crear: () => MeshStandardMaterial): MeshStandardMaterial {
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const m = crear();
  cache.set(clave, m);
  return m;
}

/** Con este reflejo propio el material brilla aunque la luz general de la pieza sea suave. */
function conReflejo(m: MeshStandardMaterial, fuerza: number) {
  if (taller) {
    m.envMap = taller.ambiente;
    m.envMapIntensity = fuerza;
  }
  return m;
}

type Dibujo = {
  mascara: Mascara;
  /** Color donde no hay veta. */
  fondo: Color;
  /** Color de la veta o del punto oscuro (canal rojo). */
  veta: Color;
  /** Color del punto claro (canal verde), si lo hay. */
  claro?: Color;
  /** Cuánto cambia el tono de una zona a otra (canal azul). */
  variacion: number;
  relieve: number;
};

/** Pinta el material mezclando sus colores según el dibujo; todos comparten las mismas imágenes. */
function pintar(m: MeshStandardMaterial, { mascara, fondo, veta, claro, variacion, relieve }: Dibujo) {
  m.color = fondo;
  if (!taller) return m;
  m.map = taller.mascaras[mascara];
  if (relieve && taller.nivel === 'alta') {
    m.bumpMap = taller.mascaras[mascara];
    m.bumpScale = relieve;
  }
  m.onBeforeCompile = (s) => {
    s.uniforms.uVeta = { value: veta };
    s.uniforms.uClaro = { value: claro ?? fondo };
    s.uniforms.uMezcla = { value: claro ? 1 : 0 };
    s.uniforms.uVariacion = { value: variacion };
    s.fragmentShader = `uniform vec3 uVeta; uniform vec3 uClaro; uniform float uMezcla; uniform float uVariacion;\n${s.fragmentShader}`.replace(
      '#include <map_fragment>',
      `vec4 dibujo = texture2D(map, vMapUv);
       diffuseColor.rgb = mix(diffuseColor.rgb, uVeta, dibujo.r);
       diffuseColor.rgb = mix(diffuseColor.rgb, uClaro, dibujo.g * uMezcla);
       diffuseColor.rgb *= 1.0 + (dibujo.b - 0.5) * uVariacion;`,
    );
  };
  return m;
}

/** Valor medio del canal rojo del dibujo de madera: con él, el tono promedio sigue siendo el de la carta. */
const MEDIA_VETA = 0.42;

/** Separa un tono en fondo claro y veta oscura sin mover su promedio. */
function vetear(hex: string, contraste: number): { fondo: Color; veta: Color } {
  const base = new Color(hex);
  return {
    fondo: base.clone().multiplyScalar(1 + contraste * MEDIA_VETA),
    veta: base.clone().multiplyScalar(1 - contraste * (1 - MEDIA_VETA)),
  };
}

function material(clave: string, a: Acabado): MeshStandardMaterial {
  return guardar(clave, () => {
    const m = new MeshStandardMaterial({ roughness: a.aspereza, metalness: 0 });
    if (a.tipo === 'madera') pintar(m, { mascara: 'madera', ...vetear(a.base, 0.6), variacion: 0.14, relieve: -0.35 });
    else if (a.tipo === 'vetas') pintar(m, { mascara: 'marmol', fondo: new Color(a.base), veta: new Color(a.veta), variacion: 0.05, relieve: 0 });
    else if (a.tipo === 'grano') {
      const [oscuro, claro] = a.puntos;
      pintar(m, { mascara: 'grano', fondo: new Color(a.base), veta: new Color(oscuro), claro: new Color(claro), variacion: 0.14, relieve: 0 });
    } else m.color = new Color(a.color);
    // El cuarzo pulido refleja la ventana; la melamina, apenas.
    if (a.aspereza < 0.3) conReflejo(m, 0.55);
    return m;
  });
}

/** Melamina del color elegido (claves de melaminas.json). */
export const materialMelamina = (clave: string) => material(`melamina-${clave}`, acabadoMelamina(clave));

export const materialCubierta = (c: Cubierta) => material(`cubierta-${c.linea}-${c.diseno}`, acabadoCubierta(c));

/** Fondo de trupán blanco y el interior que se ve al abrir. */
export const materialFondo = () => material('fondo', { tipo: 'liso', color: '#e9e8e4', aspereza: 0.8 });

const metal = (clave: string, color: string, aspereza: number, brillo: number) =>
  guardar(clave, () => conReflejo(new MeshStandardMaterial({ color: new Color(color), roughness: aspereza, metalness: brillo }), 1.7));

export const materialMetal = () => metal('metal', '#a7acb1', 0.32, 0.85);

/** Tirador en el color, el brillo metálico y la aspereza de su terminación. */
export function materialTirador(acabado: string): MeshStandardMaterial {
  const a =
    ACABADOS_TIRADOR.find((x) => x.clave === acabado) ??
    ACABADOS_TIRADOR.find((x) => x.clave === TIRADOR_POR_DEFECTO.acabado)!;
  return metal(`tirador-${a.clave}`, a.hex, a.aspereza, a.metal);
}

/** El fondo oscuro de una gola o de un tirador embutido. */
export const materialRanura = () => material('ranura', { tipo: 'liso', color: '#18191b', aspereza: 0.9 });

// La pieza y los equipos de referencia ------------------------------------------------

export const materialMuro = () => material('muro', { tipo: 'liso', color: '#dcdad6', aspereza: 0.95 });
export const materialGuardapolvo = () => material('guardapolvo', { tipo: 'liso', color: '#f4f2ee', aspereza: 0.5 });
export const materialMarcoVentana = () => material('marco-ventana', { tipo: 'liso', color: '#f3f3f1', aspereza: 0.4 });
/** El vidrio de una ventana: casi no se ve, salvo por su reflejo. */
export const materialCristal = () =>
  guardar('cristal', () => conReflejo(new MeshStandardMaterial({ color: new Color('#ffffff'), roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false }), 1));
export const materialPiso = () =>
  guardar('piso', () =>
    pintar(new MeshStandardMaterial({ roughness: 0.62, metalness: 0 }), {
      mascara: 'piso',
      ...vetear('#b8a48c', 0.4),
      claro: new Color('#5d4b39'), // la junta entre tablas
      variacion: 0.2,
      relieve: -0.5,
    }),
  );
export const materialAcero = () => metal('acero', '#c3c5c7', 0.36, 0.8);
export const materialAceroOscuro = () => metal('acero-oscuro', '#2a2c2f', 0.42, 0.5);
export const materialVidrio = () => metal('vidrio', '#0d0e10', 0.08, 0.2);
export const materialFierro = () => metal('fierro', '#17181a', 0.75, 0.2);
