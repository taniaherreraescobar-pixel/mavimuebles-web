import { ACABADOS_TIRADOR, disenoValido, LINEAS_CUBIERTA, melamina, MODELOS_TIRADOR } from '../materiales';
import { type IdFila, type Materiales, type Modulo, MODULOS, type TipoModulo, type TipoMueble } from './catalogo';
import { ajustarLargo, cambiarMedida, crearModulo, defFila, type Diseno, filasDe, nuevoDiseno, sanear } from './diseno';

/**
 * El diseño como texto corto para el enlace "Mi diseño" (…/disena-tu-mueble/#d=1~closet.closet-2m~240.60~…).
 * Solo usa letras, números y . _ ~ - para que WhatsApp no corte el enlace. Nunca lleva datos de la persona.
 *   versión ~ mueble.modelo ~ alto.fondo ~ opciones ~ materiales ~ fila_módulo_módulo… (una parte por fila) ~ v_ventana…
 */
const VERSION = '1';

const unir = (partes: (string | number | undefined)[]) => partes.map((p) => p ?? '').join('.').replace(/\.+$/, '');

export function codificar(d: Diseno): string {
  const { frentes, aereos, cuerpo, cubierta, tirador } = d.materiales;
  const { puertas, espesor, panel, barra, enL, lado } = d.opciones;
  const ventanas = Object.entries(d.ventanas ?? {}).map(([muro, v]) => unir([muro, v.desde, v.ancho, v.piso, v.alto]));
  return [
    VERSION,
    unir([d.tipo, d.modelo]),
    unir([d.medidas.alto, d.medidas.fondo]),
    [puertas, espesor && `e${espesor}`, panel && 'panel', barra && 'barra', enL && 'L', lado].filter(Boolean).join('.'),
    unir([frentes, aereos, cuerpo, cubierta?.linea, cubierta?.diseno, tirador.modelo, tirador.acabado]),
    ...filasDe(d).map((f) => [f, ...d.filas[f]!.map((m) => unir([m.tipo, m.ancho, m.cantidad, m.arriba, m.repisas]))].join('_')),
    ...(ventanas.length ? [['v', ...ventanas].join('_')] : []),
  ].join('~');
}

export function decodificar(texto: string): Diseno | null {
  if (texto.length > 2000) return null;
  const [version, tipo = '', medidas = '', opciones = '', materiales = '', ...partes] = texto.split('~');
  const filas = partes.filter((p) => !p.startsWith('v_'));
  const ventanas = partes.filter((p) => p.startsWith('v_')).flatMap((p) => p.split('_').slice(1));
  if (version !== VERSION || !filas.length) return null;
  const [t, modelo] = tipo.split('.');
  const [alto, fondo] = medidas.split('.').map(Number);
  const o = opciones.split('.');
  const [frentes, aereos, cuerpo, linea, diseno, mt, at] = materiales.split('.');
  return sanear({
    tipo: t,
    modelo,
    medidas: { alto, fondo },
    opciones: {
      puertas: o.find((x) => x === 'correderas' || x === 'batientes'),
      espesor: o.includes('e18') ? 18 : o.includes('e15') ? 15 : undefined,
      panel: o.includes('panel'),
      barra: o.includes('barra'),
      enL: o.includes('L'),
      lado: o.find((x) => x === 'izq' || x === 'der'),
    },
    materiales: { frentes, aereos, cuerpo, ...(linea ? { cubierta: { linea, diseno } } : {}), tirador: { modelo: mt, acabado: at } },
    ventanas: Object.fromEntries(
      ventanas.map((v) => {
        const [muro, desde, ancho, piso, alto] = v.split('.');
        return [muro, { desde: Number(desde || Number.NaN), ancho: Number(ancho || Number.NaN), piso: Number(piso || Number.NaN), alto: Number(alto || Number.NaN) }];
      }),
    ),
    filas: Object.fromEntries(
      filas.map((f) => {
        const [id, ...modulos] = f.split('_');
        return [
          id,
          modulos.map((m) => {
            const [mod, ancho, cantidad, arriba, repisas] = m.split('.');
            return { tipo: mod, ancho: Number(ancho || Number.NaN), cantidad: cantidad ? Number(cantidad) : undefined, arriba: arriba || undefined, repisas: repisas ? Number(repisas) : undefined };
          }),
        ];
      }),
    ),
  });
}

// Enlaces de la web (?mueble=cocina&colorCocina=…) y consultas de la versión anterior ------------------

type Antiguas = Record<string, unknown>;
const numero = (v: unknown, normal: number) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : normal);

/** Reparte el muro como lo hacía la versión anterior: lavaplatos, cocina al medio y refrigerador en la punta. */
function armar(cual: 'closet' | 'cocina', o: Antiguas): Diseno {
  const tipo: TipoMueble = cual === 'closet' ? 'closet' : o.forma === 'L' ? 'cocina-l' : 'cocina-lineal';
  const base = nuevoDiseno(tipo);
  const poner = (d: Diseno, fila: IdFila, lista: [TipoModulo, number?][], conAereos = false): Diseno => {
    const def = defFila(tipo, fila);
    const modulos: Modulo[] = lista.map(([t, n]) =>
      crearModulo(def, t, undefined, conAereos ? (t === 'cocina' ? 'campana' : 'aereo') : undefined, n));
    return { ...d, filas: { ...d.filas, [fila]: modulos } };
  };
  if (cual === 'closet') {
    const cajones = Math.min(numero(o.cajones, 2), 6);
    const cuerpos = Math.max(1, Math.ceil(numero(o.anchoCm, 200) / MODULOS.colgador.ancho[1]));
    let d = poner(base, 'a', Array.from({ length: Math.min(cuerpos, 3) }, (_, i) => (i === 0 && cajones > 0 ? ['cajones', cajones] : ['colgador'])));
    d = { ...d, opciones: { puertas: o.puertas === 'correderas' ? 'correderas' : 'batientes', espesor: Number(o.espesor) === 18 ? 18 : 15 } };
    d = cambiarMedida(cambiarMedida(d, 'alto', numero(o.altoCm, 240)), 'fondo', numero(o.fondoCm, 60));
    return ajustarLargo(d, 'a', numero(o.anchoCm, 200));
  }
  const aereos = o.aereos !== false;
  const espacios = (o.espacios ?? {}) as Antiguas;
  const cocina: [TipoModulo][] = espacios.cocina !== false ? [['cocina']] : [];
  const refrigerador: [TipoModulo][] = espacios.refrigerador !== false ? [['refrigerador']] : [];
  if (tipo === 'cocina-lineal') {
    return ajustarLargo(poner(base, 'a', [['base'], ['lavaplatos'], ...cocina, ['cajonera'], ...refrigerador], aereos), 'a', numero(o.muroACm, 300));
  }
  const d = poner(poner(base, 'a', [['base'], ...cocina, ['cajonera'], ...refrigerador], aereos), 'b', [['base'], ['lavaplatos']], aereos);
  return ajustarLargo(ajustarLargo(d, 'a', numero(o.muroACm, 300)), 'b', numero(o.muroBCm, 200));
}

/** Una consulta con el formato de la versión anterior (una página que quedó abierta). null si trae materiales desconocidos. */
export function desdeOpciones(cual: 'closet' | 'cocina', v: unknown): Diseno | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Antiguas;
  const { color, colorAereos, colorCuerpo, cubierta, tirador } = o;
  return sanear({ ...armar(cual, o), materiales: { frentes: color, aereos: colorAereos, cuerpo: colorCuerpo, cubierta, tirador } });
}

/** Los nombres que entiende `desdeParametros`: la página los saca de la dirección después de leerlos. */
export const PARAMETROS = [
  'mueble', 'puertas', 'espesor', 'forma', 'anchoCm', 'altoCm', 'fondoCm', 'cajones', 'muroACm', 'muroBCm',
  'colorCloset', 'colorClosetCuerpo', 'colorCocina', 'colorCocinaAereos', 'colorCocinaCuerpo',
  'lineaCubierta', 'disenoCubierta', 'modeloTirador', 'acabadoTirador',
];

/** Abre el diseñador desde un color, una cubierta, una manilla o una combinación. Lo que no existe se ignora. */
export function desdeParametros(p: URLSearchParams): Diseno | null {
  const pedido = p.get('mueble');
  if (pedido !== 'closet' && pedido !== 'cocina' && !p.has('modeloTirador')) return null;
  const cual = pedido === 'cocina' ? 'cocina' : 'closet';
  const o: Antiguas = Object.fromEntries(p);
  const conMedidas = ['forma', 'muroACm', 'anchoCm'].some((k) => p.has(k));
  const d = conMedidas ? armar(cual, o) : nuevoDiseno(cual === 'closet' ? 'closet' : 'cocina-lineal');
  const parte = cual === 'closet' ? 'colorCloset' : 'colorCocina';
  const color = (k: string) => (melamina(p.get(k) ?? '') ? p.get(k)! : undefined);
  const materiales: Materiales = structuredClone(d.materiales);
  if (color(parte)) {
    // Pidió un color: los demás colores del modelo listo no lo tapan.
    materiales.frentes = color(parte)!;
    materiales.aereos = color('colorCocinaAereos');
    materiales.cuerpo = color(`${parte}Cuerpo`);
  }
  const linea = LINEAS_CUBIERTA.find((l) => l.clave === p.get('lineaCubierta'));
  if (linea && materiales.cubierta) materiales.cubierta = { linea: linea.clave, diseno: disenoValido(linea.clave, p.get('disenoCubierta') ?? '') };
  if (MODELOS_TIRADOR.some((m) => m.clave === p.get('modeloTirador'))) materiales.tirador.modelo = p.get('modeloTirador')!;
  if (ACABADOS_TIRADOR.some((a) => a.clave === p.get('acabadoTirador'))) materiales.tirador.acabado = p.get('acabadoTirador')!;
  return sanear({ ...d, materiales });
}
