import { BufferAttribute, BufferGeometry } from 'three';
import { MODELOS_TIRADOR } from '../../../lib/materiales';

/** Lee el formato de herramientas/manillas/convertir.mjs. */
export function leerManilla(datos: ArrayBuffer): BufferGeometry {
  const vista = new DataView(datos);
  const nv = vista.getUint32(0, true);
  const nt = vista.getUint32(4, true);
  const centesimas = new Int16Array(datos, 8, nv * 3);
  const posiciones = Float32Array.from(centesimas, (c) => c / 100_000); // centésimas de mm → metros
  const inicioNormales = 8 + nv * 6;
  const finNormales = inicioNormales + nv * 3;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(posiciones, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(datos, inicioNormales, nv * 3), 3, true));
  g.setIndex(new BufferAttribute(new Uint16Array(datos, finNormales + (finNormales % 2), nt * 3), 1));
  return g;
}

const listas = new Map<string, BufferGeometry>();
const bajando = new Map<string, Promise<boolean>>();

/** La manilla si ya bajó. */
export const manilla = (modelo: string): BufferGeometry | undefined => listas.get(modelo);

/** Baja una manilla (unos 10 a 40 KB). Dice si quedó lista; si falla, el visor sigue con la forma simple. */
export function bajarManilla(modelo: string): Promise<boolean> {
  if (listas.has(modelo)) return Promise.resolve(true);
  if (!MODELOS_TIRADOR.some((m) => m.clave === modelo && m.forma !== 'oculto')) return Promise.resolve(false);
  let pedido = bajando.get(modelo);
  if (!pedido) {
    pedido = fetch(`/3d/manillas/${modelo}.bin`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`respondió ${r.status}`);
        listas.set(modelo, leerManilla(await r.arrayBuffer()));
        return true;
      })
      .catch((e) => {
        console.warn(`[visor] No se pudo bajar la manilla ${modelo}:`, e);
        bajando.delete(modelo);
        return false;
      });
    bajando.set(modelo, pedido);
  }
  return pedido;
}
