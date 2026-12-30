import { ajustar, LIMITES, type OpcionesCloset } from '../../../src/lib/precios';
import { ESPESOR_FONDO, type Pieza, puertasPorAncho, repartirPuertas } from './pieza';

export const ZOCALO = 10;
export const ALTO_CAJON = 20;
export const TRASLAPE_CORREDERAS = 4;
/** Ancho máximo de un cuerpo: sobre esto la melamina se pandea y las puertas pesan mucho. */
export const ANCHO_MAX_CUERPO = 100;
/** Espacio libre sobre la repisa alta (altillo interior). */
const ESPACIO_ALTILLO = 40;
/** Alto mínimo para colgar ropa sobre los cajones. */
const ALTO_COLGAR = 100;
const RETIRO_ZOCALO = 3;
const SEPARACION_RIELES = 1;
const DIAMETRO_BARRA = 2.5;
const HOLGURA_CAJON_FONDO = 5;

/** Reparte el ancho en cuerpos iguales de hasta 100 cm. */
export function anchosCuerpos(anchoCm: number): number[] {
  const n = Math.max(1, Math.ceil(anchoCm / ANCHO_MAX_CUERPO - 1e-9));
  return Array.from({ length: n }, () => anchoCm / n);
}

/** Piezas de un clóset a medida. Las medidas fuera de rango se llevan al rango permitido. */
export function piezasCloset(o: OpcionesCloset): Pieza[] {
  const avisos: string[] = [];
  const ancho = ajustar(o.anchoCm, LIMITES.closet.ancho, 'ancho', avisos);
  const alto = ajustar(o.altoCm, LIMITES.closet.alto, 'alto', avisos);
  const fondo = ajustar(o.fondoCm, LIMITES.closet.fondo, 'fondo', avisos);
  const cajones = Math.round(ajustar(o.cajones, LIMITES.closet.cajones, 'cajones', avisos, ''));
  const e = o.espesor === 18 ? 1.8 : 1.5;
  const correderas = o.puertas === 'correderas';

  // Profundidad que ocupan las puertas al frente del casco.
  const frente = correderas ? 2 * e + SEPARACION_RIELES : e;
  const zCasco = frente;
  const fondoInterior = fondo - ESPESOR_FONDO;
  const yPiso = ZOCALO;
  const yTecho = alto - e;
  const yRepisaAlta = yTecho - ESPACIO_ALTILLO - e;

  const piezas: Pieza[] = [];
  let x0 = 0;

  anchosCuerpos(ancho).forEach((w, i, cuerpos) => {
    const c = `c${i + 1}`;
    const xi = x0 + e;
    const wi = w - 2 * e;
    const dInterior = fondoInterior - zCasco;

    // Solo los costados de las puntas llegan al piso: entre medio, el zócalo pasa de corrido.
    const [pieIzq, pieDer] = [i === 0 ? 0 : yPiso, i === cuerpos.length - 1 ? 0 : yPiso];
    const inicioZocalo = i === 0 ? xi : x0;
    const finZocalo = i === cuerpos.length - 1 ? x0 + w - e : x0 + w;

    piezas.push(
      { id: `${c}-lateral-izq`, tipo: 'casco', x: x0, y: pieIzq, z: zCasco, w: e, h: alto - pieIzq, d: fondo - zCasco },
      { id: `${c}-lateral-der`, tipo: 'casco', x: x0 + w - e, y: pieDer, z: zCasco, w: e, h: alto - pieDer, d: fondo - zCasco },
      { id: `${c}-piso`, tipo: 'casco', x: xi, y: yPiso, z: zCasco, w: wi, h: e, d: dInterior },
      { id: `${c}-techo`, tipo: 'casco', x: xi, y: yTecho, z: zCasco, w: wi, h: e, d: dInterior },
      {
        id: `${c}-fondo`,
        tipo: 'casco',
        x: xi,
        y: yPiso + e,
        z: fondoInterior,
        w: wi,
        h: yTecho - yPiso - e,
        d: ESPESOR_FONDO,
      },
      { id: `${c}-zocalo`, tipo: 'zocalo', x: inicioZocalo, y: 0, z: zCasco + RETIRO_ZOCALO, w: finZocalo - inicioZocalo, h: ZOCALO, d: e },
      { id: `${c}-repisa-alta`, tipo: 'repisa', x: xi, y: yRepisaAlta, z: zCasco, w: wi, h: e, d: dInterior },
    );

    // Los cajones van en el primer cuerpo, apilados sobre el piso.
    let puedeColgar = true;
    if (i === 0 && cajones > 0) {
      for (let k = 0; k < cajones; k++) {
        piezas.push({
          id: `${c}-cajon-${k + 1}`,
          tipo: 'cajon',
          x: xi,
          y: yPiso + e + k * ALTO_CAJON,
          z: zCasco,
          w: wi,
          h: ALTO_CAJON,
          d: dInterior - HOLGURA_CAJON_FONDO,
          abre: 'tira',
        });
      }
      const yRepisaCajones = yPiso + e + cajones * ALTO_CAJON;
      piezas.push({ id: `${c}-repisa-cajones`, tipo: 'repisa', x: xi, y: yRepisaCajones, z: zCasco, w: wi, h: e, d: dInterior });
      puedeColgar = yRepisaAlta - (yRepisaCajones + e) >= ALTO_COLGAR;
    }

    if (puedeColgar) {
      piezas.push({
        id: `${c}-barra`,
        tipo: 'barra',
        x: xi,
        y: yRepisaAlta - 5 - DIAMETRO_BARRA,
        z: zCasco + (dInterior - DIAMETRO_BARRA) / 2,
        w: wi,
        h: DIAMETRO_BARRA,
        d: DIAMETRO_BARRA,
      });
    }

    if (!correderas) {
      repartirPuertas(x0, w, puertasPorAncho(w)).forEach((p, k) => {
        piezas.push({ id: `${c}-puerta-${k + 1}`, tipo: 'puerta', x: p.x, y: ZOCALO, z: 0, w: p.w, h: alto - ZOCALO, d: e, abre: p.abre });
      });
    }

    x0 += w;
  });

  if (correderas) {
    // Dos hojas que se traslapan: la izquierda en el riel de atrás y la derecha en el de adelante.
    const wHoja = (ancho + TRASLAPE_CORREDERAS) / 2;
    piezas.push(
      { id: 'hoja-1', tipo: 'puerta', x: 0, y: ZOCALO, z: e + SEPARACION_RIELES, w: wHoja, h: alto - ZOCALO, d: e, abre: 'corre' },
      { id: 'hoja-2', tipo: 'puerta', x: ancho - wHoja, y: ZOCALO, z: 0, w: wHoja, h: alto - ZOCALO, d: e, abre: 'corre' },
    );
  }

  return piezas;
}
