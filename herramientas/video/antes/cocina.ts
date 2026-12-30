import { ajustar, LIMITES, type OpcionesCocina } from '../../../src/lib/precios';
import { ESPESOR_FONDO, type Pieza, puertasPorAncho, repartirPuertas } from './pieza';

export const MODULO = 60;
export const RELLENO_MIN = 15;
export const ESQUINA = 90;
/** Fondo de los muebles bajos y de la cubierta. */
export const FONDO_BAJO = 60;
/** Altura de trabajo: suelo a cara superior de la cubierta. */
export const ALTO_BASE = 90;
export const ESPESOR_CUBIERTA = 3;
export const ZOCALO = 10;
export const FONDO_AEREO = 35;
export const ALTO_INFERIOR_AEREO = 150;
export const ALTO_SUPERIOR_AEREO = 220;
export const ANCHO_REFRIGERADOR = 70;
export const ANCHO_COCINA = 60;
const ESPESOR = 1.8;
const RETIRO_ZOCALO = 5;

/** Huecos que se dejan libres en el muro A para equipos de pie. */
export type Espacios = { refrigerador?: boolean; cocina?: boolean };

type Brazo = 'a' | 'b';
type Tramo = [number, number];

/** Hueco libre en el muro A, en las mismas coordenadas que las piezas. */
export type Hueco = { tipo: 'refrigerador' | 'cocina'; x: number; y: number; z: number; w: number; h: number; d: number };

const ALTO_HUECO = { refrigerador: 180, cocina: ALTO_BASE };

function medidas(o: OpcionesCocina) {
  const avisos: string[] = [];
  const enL = o.forma === 'L';
  const largoA = ajustar(o.muroACm, LIMITES.cocina.muro, 'muro A', avisos);
  const largoB = enL ? ajustar(o.muroBCm, LIMITES.cocina.muro, 'muro B', avisos) : 0;
  return { enL, largoA, largoB, zMuroA: enL ? largoB : FONDO_BAJO };
}

/**
 * Reparte el muro A: tramos con muebles y huecos para equipos de pie. El refrigerador va al final
 * del muro si quedan al menos 60 cm de muebles; la cocina, al centro, si quedan al menos 120 cm.
 */
function repartirMuroA(largoA: number, enL: boolean, espacios: Espacios) {
  const inicio = enL ? ESQUINA : 0;
  let fin = largoA;
  const huecos: { tipo: Hueco['tipo']; tramo: Tramo }[] = [];
  if (espacios.refrigerador && fin - inicio - ANCHO_REFRIGERADOR >= MODULO) {
    huecos.push({ tipo: 'refrigerador', tramo: [fin - ANCHO_REFRIGERADOR, fin] });
    fin -= ANCHO_REFRIGERADOR;
  }
  let tramos: Tramo[] = [[inicio, fin]];
  if (espacios.cocina && fin - inicio - ANCHO_COCINA >= 2 * MODULO) {
    const izquierda = MODULO * Math.floor((fin - inicio - ANCHO_COCINA) / 2 / MODULO);
    const desde = inicio + izquierda;
    huecos.unshift({ tipo: 'cocina', tramo: [desde, desde + ANCHO_COCINA] });
    tramos = [
      [inicio, desde],
      [desde + ANCHO_COCINA, fin],
    ];
  }
  return { tramos: tramos.filter(([a, b]) => b - a > 1e-9), huecos };
}

/** Dónde quedan el refrigerador y la cocina, para dibujarlos como referencia. */
export function huecosCocina(o: OpcionesCocina, espacios: Espacios = {}): Hueco[] {
  const { enL, largoA, zMuroA } = medidas(o);
  return repartirMuroA(largoA, enL, espacios).huecos.map(({ tipo, tramo: [desde, hasta] }) => ({
    tipo,
    x: desde,
    y: 0,
    z: zMuroA - FONDO_BAJO,
    w: hasta - desde,
    h: ALTO_HUECO[tipo],
    d: FONDO_BAJO,
  }));
}

/** Reparte un largo en módulos de 60; el sobrante va en un módulo de relleno de 15 cm o más. */
export function anchosModulos(largo: number): number[] {
  let n = Math.floor(largo / MODULO + 1e-9);
  let resto = largo - n * MODULO;
  if (resto < 1e-9) resto = 0;
  if (resto > 0 && resto < RELLENO_MIN && n > 0) {
    n -= 1;
    resto += MODULO;
  }
  return [...Array<number>(n).fill(MODULO), ...(resto > 0 ? [resto] : [])];
}

/**
 * Piezas de una cocina. El muro A corre a lo largo de x, al fondo; en L, el muro B es el de la
 * izquierda y corre a lo largo de z, desde el frente hasta la esquina. `espacios` deja libres el
 * hueco del refrigerador (al final del muro A) y el de la cocina de pie.
 */
export function piezasCocina(o: OpcionesCocina, espacios: Espacios = {}): Pieza[] {
  const { enL, largoA, largoB, zMuroA } = medidas(o);
  const e = ESPESOR;
  const piezas: Pieza[] = [];

  /** Ubica una caja dada en coordenadas del muro: u a lo largo, v desde el frente de la cubierta hacia el muro. */
  function caja(brazo: Brazo, p: { id: string; tipo: Pieza['tipo']; u: number; y: number; v: number; wu: number; h: number; dv: number; abre?: Pieza['abre'] }) {
    const { id, tipo, u, y, v, wu, h, dv, abre } = p;
    const base =
      brazo === 'a'
        ? { x: u, z: zMuroA - FONDO_BAJO + v, w: wu, d: dv }
        : { x: FONDO_BAJO - v - dv, z: u, w: dv, d: wu };
    piezas.push({ id, tipo, y, h, ...base, ...(abre ? { abre } : {}) });
  }

  /** `extremo`: si el costado de ese lado es una punta del mueble, llega al piso y tapa el zócalo. */
  function modulo(id: string, brazo: Brazo, u0: number, wu: number, alto: boolean, extremo: { izq: boolean; der: boolean }, frente?: Tramo) {
    const y0 = alto ? ALTO_INFERIOR_AEREO : 0;
    const arriba = alto ? ALTO_SUPERIOR_AEREO : ALTO_BASE - ESPESOR_CUBIERTA;
    const vFrente = alto ? FONDO_BAJO - FONDO_AEREO : 0;
    const vCasco = vFrente + e;
    const vFondo = FONDO_BAJO - ESPESOR_FONDO;
    const yPiso = alto ? y0 : ZOCALO;
    const yTecho = arriba - e;
    const interior = { u: u0 + e, wu: wu - 2 * e, v: vCasco, dv: vFondo - vCasco };

    const pieIzq = extremo.izq ? y0 : yPiso;
    const pieDer = extremo.der ? y0 : yPiso;
    caja(brazo, { id: `${id}-lateral-izq`, tipo: 'casco', u: u0, y: pieIzq, v: vCasco, wu: e, h: arriba - pieIzq, dv: FONDO_BAJO - vCasco });
    caja(brazo, { id: `${id}-lateral-der`, tipo: 'casco', u: u0 + wu - e, y: pieDer, v: vCasco, wu: e, h: arriba - pieDer, dv: FONDO_BAJO - vCasco });
    caja(brazo, { id: `${id}-piso`, tipo: 'casco', ...interior, y: yPiso, h: e });
    caja(brazo, { id: `${id}-techo`, tipo: 'casco', ...interior, y: yTecho, h: e });
    caja(brazo, { id: `${id}-fondo`, tipo: 'casco', u: u0 + e, wu: wu - 2 * e, y: yPiso + e, h: yTecho - yPiso - e, v: vFondo, dv: ESPESOR_FONDO });
    caja(brazo, { id: `${id}-repisa`, tipo: 'repisa', ...interior, y: (yPiso + e + yTecho) / 2 - e / 2, h: e });
    if (!alto) {
      const inicio = u0 + (extremo.izq ? e : 0);
      const fin = u0 + wu - (extremo.der ? e : 0);
      caja(brazo, { id: `${id}-zocalo`, tipo: 'zocalo', u: inicio, wu: fin - inicio, y: 0, h: ZOCALO, v: vCasco + RETIRO_ZOCALO, dv: e });
    }

    const [desde, hasta] = frente ?? [u0, u0 + wu];
    const yPuerta = alto ? y0 : ZOCALO;
    repartirPuertas(desde, hasta - desde, puertasPorAncho(hasta - desde)).forEach((p, k) => {
      caja(brazo, { id: `${id}-puerta-${k + 1}`, tipo: 'puerta', u: p.x, wu: p.w, y: yPuerta, h: arriba - yPuerta, v: vFrente, dv: e, abre: p.abre });
    });
  }

  function llenar(prefijo: string, brazo: Brazo, [desde, hasta]: Tramo, alto: boolean, n: { i: number }) {
    let u = desde;
    const anchos = anchosModulos(hasta - desde);
    anchos.forEach((w, i) => {
      n.i += 1;
      const seguido = enL && !alto; // junto al esquinero el mueble sigue
      const izq = i === 0 && !(seguido && brazo === 'a' && desde === ESQUINA);
      const der = i === anchos.length - 1 && !(seguido && brazo === 'b');
      modulo(`${prefijo}${n.i}`, brazo, u, w, alto, { izq, der });
      u += w;
    });
  }

  function cubierta(id: string, brazo: Brazo, [desde, hasta]: Tramo) {
    caja(brazo, { id, tipo: 'cubierta', u: desde, wu: hasta - desde, y: ALTO_BASE - ESPESOR_CUBIERTA, h: ESPESOR_CUBIERTA, v: 0, dv: FONDO_BAJO });
  }

  // Tramos del muro A con muebles, descontando la esquina y los huecos.
  const { tramos } = repartirMuroA(largoA, enL, espacios);

  /** En L, la cubierta y los aéreos del muro A también pasan sobre la esquina. */
  const conEsquina = (lista: Tramo[]): Tramo[] => {
    if (!enL) return lista;
    if (lista.length > 0 && Math.abs(lista[0][0] - ESQUINA) < 1e-9) return [[0, lista[0][1]], ...lista.slice(1)];
    return [[0, ESQUINA], ...lista];
  };

  const bajosA = { i: 0 };
  for (const t of tramos) llenar('bajo-a', 'a', t, false, bajosA);
  conEsquina(tramos).forEach((t, i) => cubierta(`cubierta-a${i + 1}`, 'a', t));

  if (enL) {
    // Esquinero en L: 90 cm por cada muro, con una puerta de 30 cm hacia cada lado.
    const sigueA = tramos.some(([desde]) => desde === ESQUINA);
    modulo('esquinero-a', 'a', 0, ESQUINA, false, { izq: false, der: !sigueA }, [FONDO_BAJO, ESQUINA]);
    modulo('esquinero-b', 'b', largoB - ESQUINA, ESQUINA - FONDO_BAJO, false, { izq: largoB <= ESQUINA, der: false });
    llenar('bajo-b', 'b', [0, largoB - ESQUINA], false, { i: 0 });
    cubierta('cubierta-b', 'b', [0, largoB - FONDO_BAJO]);
  }

  if (o.aereos) {
    const aereosA = { i: 0 };
    for (const t of conEsquina(tramos)) llenar('aereo-a', 'a', t, true, aereosA);
    if (enL) llenar('aereo-b', 'b', [0, largoB - FONDO_AEREO], true, { i: 0 });
  }

  return piezas;
}
