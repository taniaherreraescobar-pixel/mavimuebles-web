import datos from '../data/combinaciones.json';
import { type Cubierta, DISENOS_CUBIERTA, LINEAS_CUBIERTA, melamina, textoTirador, type Tirador } from './materiales';

/**
 * Combinaciones de materiales que se muestran en la portada y en /materiales. Las imágenes salen de nuestro
 * visor 3D (herramientas/renders) y siempre van rotuladas "Imagen referencial".
 */
export type Combinacion = {
  clave: string;
  nombre: string;
  mueble: 'closet' | 'cocina';
  /** Se fotografía con las puertas abiertas. */
  abierto?: boolean;
  opciones: {
    anchoCm?: number;
    altoCm?: number;
    fondoCm?: number;
    puertas?: string;
    cajones?: number;
    espesor?: number;
    forma?: string;
    muroACm?: number;
    muroBCm?: number;
    color: string;
    colorAereos?: string;
    colorCuerpo?: string;
    cubierta?: Cubierta;
    tirador: Tirador;
  };
};

export const COMBINACIONES = datos as Combinacion[];

const MEDIDAS = ['anchoCm', 'altoCm', 'fondoCm', 'puertas', 'cajones', 'espesor', 'forma', 'muroACm', 'muroBCm'] as const;

/** Los campos del panel del diseñador (por su nombre) que hay que llenar para partir de esta combinación. */
export function camposDe({ mueble, opciones: o }: Combinacion): Record<string, string> {
  const color = mueble === 'closet' ? 'colorCloset' : 'colorCocina';
  const campos: Record<string, string> = { mueble };
  for (const m of MEDIDAS) if (o[m] !== undefined) campos[m] = String(o[m]);
  campos[color] = o.color;
  if (o.colorAereos) campos.colorCocinaAereos = o.colorAereos;
  if (o.colorCuerpo) campos[`${color}Cuerpo`] = o.colorCuerpo;
  if (o.cubierta) {
    campos.lineaCubierta = o.cubierta.linea;
    campos.disenoCubierta = o.cubierta.diseno;
  }
  campos.modeloTirador = o.tirador.modelo;
  campos.acabadoTirador = o.tirador.acabado;
  return campos;
}

/** Enlace al diseñador con esta combinación ya puesta. */
export const enlaceDiseno = (c: Combinacion) => `/disena-tu-mueble/?${new URLSearchParams(camposDe(c))}`;

export type MaterialDe = { parte: string; nombre: string; hex?: string; madera?: boolean };

/** La ficha de materiales, con los nombres del catálogo. */
export function materialesDe({ mueble, opciones: o }: Combinacion): MaterialDe[] {
  const color = (parte: string, clave: string): MaterialDe => {
    const m = melamina(clave);
    return { parte, nombre: m?.nombre ?? clave, hex: m?.hex ?? undefined, madera: m?.familia === 'madera' };
  };
  const lista: MaterialDe[] = [];
  if (mueble === 'closet') lista.push(color('Puertas', o.color));
  else if (o.colorAereos) lista.push(color('Muebles base', o.color), color('Muebles aéreos', o.colorAereos));
  else lista.push(color('Muebles', o.color));
  if (o.colorCuerpo) lista.push(color('Interior y costados', o.colorCuerpo));
  if (o.cubierta) {
    const d = DISENOS_CUBIERTA.find((x) => x.clave === o.cubierta!.diseno);
    const l = LINEAS_CUBIERTA.find((x) => x.clave === o.cubierta!.linea);
    lista.push({ parte: 'Cubierta', nombre: `${d?.nombre} (${l?.nombre})`, hex: d?.hex, madera: d?.aspecto === 'madera' });
  }
  lista.push({ parte: 'Manilla', nombre: textoTirador(o.tirador) });
  return lista;
}
