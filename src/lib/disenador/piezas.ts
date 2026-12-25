import { type Arriba, type IdFila, type Modulo, mueble } from './catalogo';
import { ALTO_CAJON, type Diseno, ESQUINA_COCINA, esquinaDe, filasDe, largoDe } from './diseno';

/**
 * De un diseño a sus piezas, en cm. El origen está abajo, a la izquierda y al frente: x crece hacia la derecha,
 * y hacia arriba y z hacia el muro del fondo. (La escena 3D invierte z.)
 */
export type Caja = { x: number; y: number; z: number; w: number; h: number; d: number };
/** Hacia dónde da la cara: al frente, a la derecha (muro lateral) o hacia el muro del fondo (isla). */
export type Mira = 'frente' | 'derecha' | 'atras';
export type TipoPieza = 'casco' | 'puerta' | 'cajon' | 'repisa' | 'barra' | 'cubierta' | 'zocalo';
/** Qué color le toca. 'cuerpo-aereo' es el cuerpo de un aéreo: sigue al cuerpo o, si no hay, a los aéreos. */
export type ColorPieza = 'frentes' | 'aereos' | 'cuerpo' | 'cuerpo-aereo' | 'cubierta' | 'metal' | 'fondo';
/** `izq` o `der`: lado de la bisagra mirando la puerta de frente. `corre-…`: hoja corredera y el lado de su manilla. `tira`: cajón. */
export type Apertura = 'izq' | 'der' | 'corre-izq' | 'corre-der' | 'tira';

export type Pieza = Caja & {
  id: string;
  tipo: TipoPieza;
  color: ColorPieza;
  mira: Mira;
  abre?: Apertura;
  /** Cajón que queda detrás de una puerta: sin manilla. */
  interior?: boolean;
  /** Fondo de la caja de un cajón, detrás de su frente. */
  caja?: number;
  /** Lugar del cajón contando desde abajo: abiertos, salen escalonados. */
  orden?: number;
  /** Calados de la cubierta para el lavaplatos. */
  calados?: { x: number; z: number; w: number; d: number }[];
};

export type TipoEquipo = 'refrigerador' | 'cocina' | 'campana' | 'encimera' | 'lavaplatos' | 'horno' | 'microondas' | 'tv';
/** Se dibujan de referencia: no van incluidos. */
export type Equipo = Caja & { tipo: TipoEquipo; mira: Mira };
/** El espacio de cada módulo, para elegirlo tocando el 3D. */
export type Zona = Caja & { fila: IdFila; i: number; parte: 'abajo' | 'arriba'; mira: Mira };

export type Armado = {
  piezas: Pieza[];
  equipos: Equipo[];
  zonas: Zona[];
  muros: 'atras' | 'L';
  medidas: { ancho: number; alto: number; fondo: number };
};

const ESPESOR_FONDO = 0.3;
const LUZ = 0.3;
const ALTO_BASE = 90;
const ESPESOR_CUBIERTA = 3;
const FONDO_AEREO = 35;
const DESDE_AEREO = 150;
const RETIRO_ZOCALO = 5;
const PASILLO_ISLA = 100;
const VUELO_BARRA = 30;
const BARRA = 2.5;
export const LAVAPLATOS = { largo: 54, fondo: 38 };

/** Lo que va colgado en el muro fuera de la cocina. */
const COLGADOS: Partial<Record<Diseno['tipo'], { aereo: [number, number]; fondo: number; repisas: number[] }>> = {
  escritorio: { aereo: [145, 190], fondo: 30, repisas: [118, 152] },
  'mueble-tv': { aereo: [160, 200], fondo: 30, repisas: [165] },
  recibidor: { aereo: [150, 190], fondo: 20, repisas: [150] },
};
const ALTO_PANEL: Partial<Record<Diseno['tipo'], number>> = { 'mueble-tv': 190, recibidor: 200 };

/** Caja vista de frente al mueble: u a lo largo de izquierda a derecha, v desde el muro hacia afuera. */
type Local = { u: number; w: number; y: number; h: number; v: number; d: number };
type Extra = Partial<Pick<Pieza, 'abre' | 'interior' | 'caja' | 'orden' | 'calados'>>;

export const puertasPorAncho = (ancho: number) => (ancho >= 80 ? 2 : 1);

/** Altos de los cajones de abajo hacia arriba: con 3 o más, el de arriba es más bajo. */
function altosCajones(n: number, alto: number): number[] {
  if (n < 3) return Array(n).fill(alto / n);
  const chico = Math.min(alto / n, Math.max(14, alto * 0.22));
  return [...Array(n - 1).fill((alto - chico) / (n - 1)), chico];
}

/** Repisas parejas entre dos alturas. */
const parejas = (n: number, desde: number, hasta: number, e: number) =>
  Array.from({ length: n }, (_, i) => desde + ((hasta - desde - n * e) * (i + 1)) / (n + 1) + i * e);

/** Alturas de las repisas de muro, centradas a 1,4 m. */
export function alturasRepisas(n: number, separacion: number): number[] {
  const total = (n - 1) * separacion;
  const desde = Math.max(30, Math.min(140 - total / 2, 230 - total));
  return Array.from({ length: n }, (_, i) => desde + i * separacion);
}

export function armar(d: Diseno): Armado {
  const { tipo, medidas, opciones } = d;
  const e = opciones.espesor === 15 ? 1.5 : 1.8;
  const piezas: Pieza[] = [];
  const equipos: Equipo[] = [];
  const zonas: Zona[] = [];
  const esCocina = mueble(tipo).cubierta;
  const largoA = largoDe(d, 'a');
  const enL = tipo === 'cocina-l' || opciones.enL === true;
  const largoB = enL ? largoDe(d, 'b') : 0;
  const largoIsla = tipo === 'cocina-isla' ? largoDe(d, 'isla') : 0;
  const fondoIsla = 60 + (opciones.barra ? VUELO_BARRA : 0);
  const fondo = tipo === 'repisas' || !esCocina ? medidas.fondo : 60;
  const zMuro = enL ? largoB : largoIsla ? fondoIsla + PASILLO_ISLA + 60 : fondo;
  const [xA, xIsla] = [Math.max(0, (largoIsla - largoA) / 2), Math.max(0, (largoA - largoIsla) / 2)];

  const lugar = (f: IdFila, c: Local): Caja & { mira: Mira } => {
    const { y, h } = c;
    if (f === 'a') return { x: xA + c.u, y, z: zMuro - c.v - c.d, w: c.w, h, d: c.d, mira: 'frente' };
    if (f === 'b') return { x: c.v, y, z: c.u, w: c.d, h, d: c.w, mira: 'derecha' };
    return { x: xIsla + largoIsla - c.u - c.w, y, z: c.v, w: c.w, h, d: c.d, mira: 'atras' };
  };
  const pieza = (f: IdFila, id: string, t: Pieza['tipo'], color: ColorPieza, c: Local, extra: Extra = {}) =>
    void piezas.push({ id, tipo: t, color, ...lugar(f, c), ...extra });
  const equipo = (f: IdFila, t: TipoEquipo, c: Local) => void equipos.push({ tipo: t, ...lugar(f, c) });

  type Cuerpo = {
    u: number; w: number; y0: number; y1: number; v: number; d: number;
    pie?: { izq: boolean; der: boolean }; color?: ColorPieza; repisas?: number[]; techo?: boolean; piso?: boolean; fondo?: boolean;
  };
  /** La caja de un módulo: costados, piso, techo, fondo y repisas. `pie`: qué costados llegan al suelo. */
  function cuerpo(f: IdFila, id: string, c: Cuerpo) {
    const { u, w, y0, y1, v, d: dc, color = 'cuerpo', repisas = [], techo = true, piso = true } = c;
    const [izq, der] = [c.pie?.izq ? 0 : y0, c.pie?.der ? 0 : y0];
    const interior = { u: u + e, w: w - 2 * e, v: v + ESPESOR_FONDO, d: dc - ESPESOR_FONDO };
    pieza(f, `${id}-lateral-izq`, 'casco', color, { u, w: e, y: izq, h: y1 - izq, v, d: dc });
    pieza(f, `${id}-lateral-der`, 'casco', color, { u: u + w - e, w: e, y: der, h: y1 - der, v, d: dc });
    if (piso) pieza(f, `${id}-piso`, 'casco', color, { ...interior, y: y0, h: e });
    if (techo) pieza(f, `${id}-techo`, 'casco', color, { ...interior, y: y1 - e, h: e });
    if (c.fondo !== false) {
      const y = y0 + (piso ? e : 0);
      pieza(f, `${id}-fondo`, 'casco', color === 'cuerpo' ? 'fondo' : color, { u: u + e, w: w - 2 * e, y, h: y1 - (techo ? e : 0) - y, v, d: ESPESOR_FONDO });
    }
    repisas.forEach((y, i) => pieza(f, `${id}-repisa-${i + 1}`, 'repisa', color, { ...interior, d: interior.d - 1, y, h: e }));
  }
  function zocalo(f: IdFila, id: string, u: number, w: number, v: number, alto: number, pie: { izq: boolean; der: boolean }) {
    const [desde, hasta] = [u + (pie.izq ? e : 0), u + w - (pie.der ? e : 0)];
    pieza(f, `${id}-zocalo`, 'zocalo', 'frentes', { u: desde, w: hasta - desde, y: 0, h: alto, v: v - RETIRO_ZOCALO - e, d: e });
  }
  /** Puertas entre dos alturas; `v` es donde termina el cuerpo. */
  function puertas(f: IdFila, id: string, u: number, w: number, y0: number, y1: number, v: number, color: ColorPieza = 'frentes', primera = 1) {
    const n = puertasPorAncho(w);
    const wp = (w - n * LUZ) / n;
    for (let i = 0; i < n; i++) {
      pieza(f, `${id}-puerta-${primera + i}`, 'puerta', color, { u: u + LUZ / 2 + i * (wp + LUZ), w: wp, y: y0, h: y1 - y0, v, d: e }, { abre: i === 1 ? 'der' : 'izq' });
    }
  }
  /** Frentes de cajón, uno sobre otro, con su caja detrás. */
  function cajonera(f: IdFila, id: string, u: number, w: number, y0: number, altos: number[], v: number, caja: number, interior = false) {
    let y = y0;
    altos.forEach((h, i) => {
      pieza(f, `${id}-cajon-${i + 1}`, 'cajon', interior ? 'cuerpo' : 'frentes', { u: u + LUZ / 2, w: w - LUZ, y: y + LUZ / 2, h: h - LUZ, v, d: e }, { abre: 'tira', caja, orden: i, ...(interior ? { interior } : {}) });
      y += h;
    });
  }

  // Filas de muebles sobre el piso ------------------------------------------------------

  /** Deja un hueco entre los muebles: el costado del vecino llega al suelo. */
  const esHueco = (x: Modulo | undefined) => !x || ['libre', 'cocina', 'refrigerador', 'puesto', 'torre-refri'].includes(x.tipo);

  function filaBaja(f: IdFila, modulos: Modulo[], inicio: number, seguido: { izq: boolean; der: boolean }) {
    const isla = f === 'isla';
    const alto = esCocina ? ALTO_BASE : medidas.alto;
    const cubierta = esCocina ? ESPESOR_CUBIERTA : e;
    const y1 = alto - cubierta;
    const zoc = esCocina ? 10 : 5;
    // En la isla, un panel tapa la espalda de los muebles y la barra vuela 30 cm.
    const atras = isla ? (opciones.barra ? VUELO_BARRA : 0) + e : 0;
    const total = isla ? fondoIsla : fondo;
    const vFrente = total - e;
    const dCuerpo = vFrente - atras;

    let u = inicio;
    const tramos: { desde: number; hasta: number; calados: Local[] }[] = [];
    let tramo: (typeof tramos)[number] | null = null;

    modulos.forEach((m, i) => {
      const id = `${f}${i + 1}`;
      const w = m.ancho;
      const [antes, despues] = [modulos[i - 1], modulos[i + 1]];
      const pie = { izq: i === 0 ? !seguido.izq : esHueco(antes), der: i === modulos.length - 1 ? !seguido.der : esHueco(despues) };
      const esTorre = m.tipo.startsWith('torre');
      const altoZona = esTorre || m.tipo === 'refrigerador' ? medidas.alto : alto;
      zonas.push({ fila: f, i, parte: 'abajo', ...lugar(f, { u, w, y: 0, h: altoZona, v: 0, d: total }) });

      if (esTorre) torre(f, id, m, u, pie);
      else if (m.tipo === 'refrigerador') equipo(f, 'refrigerador', { u, w, y: 0, h: 180, v: 0, d: 60 });
      else if (m.tipo === 'cocina') equipo(f, 'cocina', { u, w, y: 0, h: ALTO_BASE, v: 0, d: 60 });
      else if (m.tipo === 'puesto') {
        // Entre dos puestos va un solo costado, y otro en cada punta.
        if (!antes || antes.tipo === 'puesto') pieza(f, `${id}-lateral`, 'casco', 'cuerpo', { u, w: e, y: 0, h: y1, v: 0, d: vFrente });
        if (!despues) pieza(f, `${id}-lateral-der`, 'casco', 'cuerpo', { u: u + w - e, w: e, y: 0, h: y1, v: 0, d: vFrente });
        const [desde, hasta] = [u + (!antes || antes.tipo === 'puesto' ? e : 0), u + w - (despues ? 0 : e)];
        pieza(f, `${id}-amarra`, 'casco', 'cuerpo', { u: desde, w: hasta - desde, y: y1 - 25, h: 25, v: 0, d: e });
      } else if (m.tipo !== 'libre') {
        const n = m.tipo === 'abierto' ? m.cantidad! : m.tipo === 'cajonera' ? 0 : alto > 60 ? 1 : 0;
        const abierto = m.tipo === 'abierto';
        cuerpo(f, id, { u, w, y0: zoc, y1, v: atras, d: dCuerpo, pie, techo: m.tipo !== 'lavaplatos', repisas: parejas(n, zoc + e, y1 - e, e).map((y) => (m.tipo === 'lavaplatos' ? Math.min(y, 40) : y)) });
        zocalo(f, id, u, w, vFrente, zoc, pie);
        if (m.tipo === 'cajonera') cajonera(f, id, u, w, zoc, altosCajones(m.cantidad!, y1 - zoc), vFrente, Math.min(50, dCuerpo - 5));
        else if (!abierto) puertas(f, id, u, w, zoc, y1, vFrente);
      }

      if (esTorre || ['refrigerador', 'cocina', 'libre'].includes(m.tipo)) tramo = null;
      else {
        if (!tramo) tramos.push((tramo = { desde: u, hasta: u, calados: [] }));
        tramo.hasta = u + w;
        const centro = u + w / 2;
        if (m.tipo === 'lavaplatos') {
          // Más cerca del frente, para dejar atrás el lugar de la grifería.
          const calado: Local = { u: centro - LAVAPLATOS.largo / 2, w: LAVAPLATOS.largo, y: alto, h: 1, v: total - 28 - LAVAPLATOS.fondo / 2, d: LAVAPLATOS.fondo };
          tramo.calados.push(calado);
          equipo(f, 'lavaplatos', calado);
        }
        if (m.tipo === 'encimera') equipo(f, 'encimera', { u: centro - 28, w: 56, y: alto, h: 1, v: total - 56, d: 49 });
      }
      u += w;
    });

    // El esquinero también lleva cubierta.
    const fin = u;
    if (seguido.izq) {
      if (tramos[0]?.desde === inicio) tramos[0].desde = 0;
      else tramos.unshift({ desde: 0, hasta: inicio, calados: [] });
    }
    if (seguido.der) {
      const hasta = fin + ESQUINA_COCINA - 60;
      if (tramos.at(-1)?.hasta === fin) tramos.at(-1)!.hasta = hasta;
      else tramos.push({ desde: fin, hasta, calados: [] });
    }
    tramos.forEach((t, i) => {
      const calados = t.calados.map((c) => {
        const { x, z, w, d: dd } = lugar(f, c);
        return { x, z, w, d: dd };
      });
      pieza(f, `cubierta-${f}${i + 1}`, 'cubierta', esCocina ? 'cubierta' : 'cuerpo', { u: t.desde, w: t.hasta - t.desde, y: alto - cubierta, h: cubierta, v: 0, d: total }, calados.length ? { calados } : {});
      if (isla) pieza(f, `isla-espalda-${i + 1}`, 'casco', 'frentes', { u: t.desde, w: t.hasta - t.desde, y: 0, h: y1, v: atras - e, d: e });
    });
  }

  /** Mueble alto hasta la altura de los aéreos. */
  function torre(f: IdFila, id: string, m: Modulo, u: number, pie: { izq: boolean; der: boolean }) {
    const [w, y1, vFrente] = [m.ancho, medidas.alto, fondo - e];
    const base = { u, w, y1, v: 0, d: vFrente };
    if (m.tipo === 'torre-refri') {
      const desde = 182;
      cuerpo(f, id, { ...base, y0: desde, pie: { izq: true, der: true } });
      puertas(f, id, u, w, desde, y1, vFrente);
      equipo(f, 'refrigerador', { u: u + e, w: w - 2 * e, y: 0, h: 178, v: 0, d: Math.min(60, fondo) });
      return;
    }
    const zoc = 10;
    zocalo(f, id, u, w, vFrente, zoc, pie);
    if (m.tipo === 'torre-horno') {
      const [horno, micro, altillo] = [62, 124, 164];
      cuerpo(f, id, { ...base, y0: zoc, pie, repisas: [horno, micro, altillo] });
      puertas(f, id, u, w, zoc, horno + e, vFrente);
      puertas(f, id, u, w, altillo, y1, vFrente, 'frentes', 3);
      equipo(f, 'horno', { u: u + e, w: w - 2 * e, y: horno + e, h: micro - horno - e, v: ESPESOR_FONDO, d: fondo - ESPESOR_FONDO });
      equipo(f, 'microondas', { u: u + e, w: w - 2 * e, y: micro + e, h: altillo - micro - e, v: ESPESOR_FONDO, d: fondo - ESPESOR_FONDO });
      return;
    }
    cuerpo(f, id, { ...base, y0: zoc, pie, repisas: parejas(m.cantidad!, zoc + e, y1 - e, e) });
    puertas(f, id, u, w, zoc, DESDE_AEREO, vFrente);
    puertas(f, id, u, w, DESDE_AEREO, y1, vFrente, 'frentes', 3);
  }

  /** Lo que va colgado arriba de cada módulo. */
  function filaAlta(f: IdFila, modulos: Modulo[], inicio: number) {
    let u = inicio;
    const colgados = COLGADOS[tipo];
    const v = opciones.panel ? e : 0;
    modulos.forEach((m, i) => {
      const id = `${f}${i + 1}-arriba`;
      if (m.arriba) {
        const [y0, y1] = esCocina ? [DESDE_AEREO, medidas.alto] : colgados!.aereo;
        const prof = esCocina ? FONDO_AEREO : colgados!.fondo;
        let [zy, zh] = [y0, y1 - y0];
        if (m.arriba === 'campana') equipo(f, 'campana', { u, w: m.ancho, y: y0, h: y1 - y0, v: 0, d: 50 });
        else if (m.arriba === 'repisa') {
          const alturas = colgados!.repisas;
          alturas.forEach((y, k) => pieza(f, `${id}-${k + 1}`, 'repisa', 'aereos', { u, w: m.ancho, y, h: e, v, d: Math.min(prof, 24) }));
          [zy, zh] = [alturas[0] - 4, alturas.at(-1)! - alturas[0] + 24];
        } else aereo(f, id, m.arriba, { u, w: m.ancho, y0, y1, v, prof });
        zonas.push({ fila: f, i, parte: 'arriba', ...lugar(f, { u, w: m.ancho, y: zy, h: zh, v: 0, d: prof + v }) });
      }
      u += m.ancho;
    });
  }
  /** `frente`: la parte que se ve, cuando el resto queda detrás del otro muro. */
  function aereo(f: IdFila, id: string, cual: Arriba, c: { u: number; w: number; y0: number; y1: number; v: number; prof: number }, frente = { u: c.u, w: c.w }) {
    const conPuertas = cual === 'aereo';
    cuerpo(f, id, { ...c, d: c.prof - e, color: conPuertas ? 'cuerpo-aereo' : 'aereos', repisas: parejas(c.y1 - c.y0 > 80 ? 2 : 1, c.y0 + e, c.y1 - e, e) });
    if (conPuertas) puertas(f, id, frente.u, frente.w, c.y0, c.y1, c.v + c.prof - e, 'aereos');
  }

  function esquinaCocina(a: Modulo[], b: Modulo[]) {
    const [y0, y1, d60] = [10, ALTO_BASE - ESPESOR_CUBIERTA, 60 - e];
    const repisas = parejas(1, y0 + e, y1 - e, e);
    const pieA = { izq: false, der: esHueco(a[0]) || a[0].tipo.startsWith('torre') };
    cuerpo('a', 'esq-a', { u: 0, w: 90, y0, y1, v: 0, d: d60, pie: pieA, repisas });
    puertas('a', 'esq-a', 60, 30, y0, y1, d60);
    zocalo('a', 'esq-a', 60, 30, d60, 10, { izq: false, der: pieA.der });
    const u = largoB - ESQUINA_COCINA;
    const pieB = { izq: esHueco(b.at(-1)) || b.at(-1)!.tipo.startsWith('torre'), der: false };
    cuerpo('b', 'esq-b', { u, w: 30, y0, y1, v: 0, d: d60, pie: pieB, repisas });
    puertas('b', 'esq-b', u, 30, y0, y1, d60);
    zocalo('b', 'esq-b', u, 30, d60, 10, { izq: pieB.izq, der: false });

    const cual = [a[0].arriba, b.at(-1)!.arriba].find((x) => x === 'aereo' || x === 'aereo-abierto');
    if (!cual) return;
    const alturas = { y0: DESDE_AEREO, y1: medidas.alto, v: 0, prof: FONDO_AEREO };
    aereo('a', 'esq-arriba-a', cual, { u: 0, w: 90, ...alturas }, { u: 35, w: 55 });
    aereo('b', 'esq-arriba-b', cual, { u, w: 55, ...alturas });
  }

  // Clóset y walk-in --------------------------------------------------------------------

  function cuerposRopa(f: IdFila, modulos: Modulo[], inicio: number, seguido: { izq: boolean; der: boolean }) {
    const esCloset = tipo === 'closet';
    const correderas = opciones.puertas === 'correderas';
    const frente = !esCloset ? 0 : correderas ? 2 * e + 1 : e;
    const [alto, zoc, vFrente] = [medidas.alto, 10, fondo - frente];
    const barra = (id: string, u: number, w: number, y: number) =>
      pieza(f, id, 'barra', 'metal', { u: u + e, w: w - 2 * e, y, h: BARRA, v: (vFrente - BARRA) / 2, d: BARRA });

    let u = inicio;
    modulos.forEach((m, i) => {
      const id = `${f}${i + 1}`;
      const w = m.ancho;
      const pie = { izq: i === 0 && !seguido.izq, der: i === modulos.length - 1 && !seguido.der };
      zonas.push({ fila: f, i, parte: 'abajo', ...lugar(f, { u, w, y: 0, h: alto, v: 0, d: fondo }) });
      const n = m.cantidad ?? 0;
      // En los clósets bajos el altillo se achica: así queda alto para dos barras o para la TV.
      const altillo = m.tipo === 'doble-barra' || m.tipo === 'tv' ? Math.min(40, Math.max(27, alto - 200)) : 40;
      const yRepisa = alto - e - altillo - e;
      const sobreCajones = zoc + e + n * ALTO_CAJON;
      const repisas =
        m.tipo === 'estantes' ? parejas(n, zoc + e, alto - e, e)
        : m.tipo === 'cajones-repisas' ? [sobreCajones, ...parejas(m.repisas!, sobreCajones + e, alto - e, e)]
        : m.tipo === 'cajones' || m.tipo === 'tv' ? [yRepisa, sobreCajones]
        : [yRepisa];
      cuerpo(f, id, { u, w, y0: zoc, y1: alto, v: 0, d: vFrente, pie, repisas });
      zocalo(f, id, u, w, vFrente, zoc, pie);
      if (m.tipo === 'tv') nichoTv(f, id, u, w, n, sobreCajones, yRepisa, vFrente, esCloset && !correderas, correderas);
      else if (m.tipo === 'cajones' || m.tipo === 'cajones-repisas') {
        // Los del walk-in van a la vista; los del clóset, detrás de las puertas.
        cajonera(f, id, u + e, w - 2 * e, zoc + e, Array(n).fill(ALTO_CAJON), vFrente - e, vFrente - 8, esCloset);
        if (m.tipo === 'cajones' && yRepisa - sobreCajones - e >= 100) barra(`${id}-barra-1`, u, w, yRepisa - 5 - BARRA);
      } else if (m.tipo !== 'estantes') {
        const y = yRepisa - 5 - BARRA;
        barra(`${id}-barra-1`, u, w, y);
        if (m.tipo === 'doble-barra') barra(`${id}-barra-2`, u, w, zoc + (y - zoc) / 2);
      }
      if (esCloset && !correderas && m.tipo !== 'tv') puertas(f, id, u, w, zoc, alto, vFrente);
      u += w;
    });
    if (correderas) {
      // Dos hojas que se traslapan 4 cm: la izquierda en el riel de atrás y la derecha en el de adelante.
      const w = (largoA + 4) / 2;
      const hoja = { y: zoc, h: alto - zoc, d: e, w };
      pieza('a', 'hoja-1', 'puerta', 'frentes', { ...hoja, u: 0, v: vFrente }, { abre: 'corre-izq' });
      pieza('a', 'hoja-2', 'puerta', 'frentes', { ...hoja, u: largoA - w, v: vFrente + e + 1 }, { abre: 'corre-der' });
    }
  }

  /**
   * El nicho de la TV: cajones abajo (en dos columnas si hay ancho) y altillo arriba. No lleva puerta adelante.
   * `tapado`: los frentes van por fuera del cuerpo, como las puertas de los módulos vecinos.
   */
  function nichoTv(f: IdFila, id: string, u: number, w: number, filas: number, base: number, techo: number, vFrente: number, tapado: boolean, interior: boolean) {
    const columnas = w >= 90 ? 2 : 1;
    const desde = tapado ? 10 : 10 + e;
    const altos = Array(filas).fill((base + (tapado ? e : 0) - desde) / filas);
    const ancho = tapado ? w / columnas : (w - (columnas + 1) * e) / columnas;
    for (let i = 0; i < columnas; i++) {
      const uc = tapado ? u + i * ancho : u + e + i * (ancho + e);
      cajonera(f, `${id}-col-${i + 1}`, uc, ancho, desde, altos, tapado ? vFrente : vFrente - e, vFrente - 8, interior);
    }
    if (columnas === 2) {
      pieza(f, `${id}-division`, 'casco', 'cuerpo', { u: u + (w - e) / 2, w: e, y: 10 + e, h: base - 10 - e, v: ESPESOR_FONDO, d: vFrente - ESPESOR_FONDO - 1 });
    }
    if (tapado) puertas(f, id, u, w, techo, medidas.alto, vFrente);
    const libre = techo - base - e;
    const wTv = Math.min(124, w - 2 * e - 8, (libre - 8) / 0.57);
    const hTv = wTv * 0.57;
    equipo(f, 'tv', { u: u + (w - wTv) / 2, w: wTv, y: base + e + (libre - hTv) / 2, h: hTv, v: 3, d: 4 });
  }

  /** Repisas en L en la esquina del walk-in: entran por los dos lados. */
  function esquinaRopa() {
    const [alto, zoc, lado] = [medidas.alto, 10, esquinaDe(d)];
    const u = largoB - lado;
    [zoc, ...parejas(5, zoc + e, alto - e, e), alto - e].forEach((y, i) => {
      pieza('a', `esq-a-repisa-${i}`, 'repisa', 'cuerpo', { u: 0, w: lado, y, h: e, v: ESPESOR_FONDO, d: fondo - ESPESOR_FONDO });
      pieza('b', `esq-b-repisa-${i}`, 'repisa', 'cuerpo', { u, w: lado - fondo, y, h: e, v: ESPESOR_FONDO, d: fondo - ESPESOR_FONDO });
    });
    pieza('a', 'esq-a-fondo', 'casco', 'fondo', { u: ESPESOR_FONDO, w: lado - ESPESOR_FONDO, y: zoc, h: alto - zoc, v: 0, d: ESPESOR_FONDO });
    pieza('b', 'esq-b-fondo', 'casco', 'fondo', { u, w: lado - ESPESOR_FONDO, y: zoc, h: alto - zoc, v: 0, d: ESPESOR_FONDO });
    const v = fondo - RETIRO_ZOCALO - e;
    pieza('a', 'esq-a-zocalo', 'zocalo', 'frentes', { u: v, w: lado - v, y: 0, h: zoc, v, d: e });
    pieza('b', 'esq-b-zocalo', 'zocalo', 'frentes', { u, w: lado - fondo + RETIRO_ZOCALO, y: 0, h: zoc, v, d: e });
  }

  function repisasDeMuro(modulos: Modulo[]) {
    let u = 0;
    modulos.forEach((m, i) => {
      const id = `a${i + 1}`;
      const w = m.ancho;
      const alturas = m.cantidad ? alturasRepisas(m.cantidad, medidas.alto) : [100];
      const [y0, y1] = [alturas[0], alturas.at(-1)! + e];
      if (m.tipo === 'flotantes') alturas.forEach((y, k) => pieza('a', `${id}-repisa-${k + 1}`, 'repisa', 'frentes', { u, w, y, h: e, v: 0, d: fondo }));
      if (m.tipo === 'columna') cuerpo('a', id, { u, w, y0, y1, v: 0, d: fondo, color: 'frentes', repisas: alturas.slice(1, -1) });
      zonas.push({ fila: 'a', i, parte: 'abajo', ...lugar('a', { u, w, y: y0 - 2, h: y1 - y0 + 24, v: 0, d: fondo }) });
      u += w;
    });
  }

  // ---------------------------------------------------------------------------------------

  const { a = [], b = [], isla = [] } = d.filas;
  if (tipo === 'repisas') repisasDeMuro(a);
  else if (tipo === 'closet' || tipo === 'walk-in') {
    cuerposRopa('a', a, enL ? esquinaDe(d) : 0, { izq: false, der: false });
    if (enL) {
      cuerposRopa('b', b, 0, { izq: false, der: false });
      esquinaRopa();
    }
  } else {
    for (const f of filasDe(d)) {
      const modulos = { a, b, isla }[f];
      const seguido = { izq: tipo === 'cocina-l' && f === 'a', der: tipo === 'cocina-l' && f === 'b' };
      const inicio = seguido.izq ? ESQUINA_COCINA : 0;
      filaBaja(f, modulos, inicio, seguido);
      filaAlta(f, modulos, inicio);
    }
    if (tipo === 'cocina-l') esquinaCocina(a, b);
    if (opciones.panel) {
      const desde = medidas.alto;
      pieza('a', 'panel', 'casco', 'frentes', { u: 0, w: largoA, y: desde, h: ALTO_PANEL[tipo]! - desde, v: 0, d: e });
    }
    if (tipo === 'mueble-tv') {
      const w = Math.min(124, largoA * 0.75);
      equipo('a', 'tv', { u: (largoA - w) / 2, w, y: medidas.alto + 7, h: w * 0.57, v: 6, d: 4 });
    }
  }

  const cajas: Caja[] = [...piezas, ...equipos, ...zonas.filter((z) => z.parte === 'abajo')];
  return {
    piezas,
    equipos,
    zonas,
    muros: enL ? 'L' : 'atras',
    medidas: {
      ancho: Math.max(xA + largoA, largoIsla),
      alto: Math.max(...cajas.map((c) => c.y + c.h)),
      fondo: zMuro,
    },
  };
}
