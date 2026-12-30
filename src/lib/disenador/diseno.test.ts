import { describe, expect, it } from 'vitest';
import { melamina, MODELOS_TIRADOR } from '../materiales';
import { MODULOS, MUEBLES, mueble, type TipoMueble } from './catalogo';
import {
  agregar,
  ajustarLargo,
  cambiarAncho,
  cambiarArriba,
  cambiarCantidad,
  cambiarMedida,
  cambiarTipo,
  type Diseno,
  filasDe,
  largoDe,
  mover,
  murosVentana,
  nuevoDiseno,
  ponerOpcion,
  ponerVentana,
  quitar,
  sanear,
} from './diseno';

const TIPOS = MUEBLES.map((m) => m.clave);
/** Todo diseño que sale de una función se puede fabricar: módulos permitidos, cada ancho y cada largo dentro de sus límites. */
function fabricable(d: Diseno) {
  const m = mueble(d.tipo);
  for (const f of filasDe(d)) {
    const def = m.filas.find((x) => x.id === f)!;
    const fila = d.filas[f]!;
    expect(fila.length, `${d.tipo} ${f}`).toBeGreaterThan(0);
    expect(fila.length).toBeLessThanOrEqual(15);
    for (const x of fila) {
      const [min, max] = MODULOS[x.tipo].ancho;
      expect(def.modulos).toContain(x.tipo);
      expect(Number.isInteger(x.ancho)).toBe(true);
      expect(x.ancho, `${d.tipo} ${x.tipo}`).toBeGreaterThanOrEqual(min);
      expect(x.ancho, `${d.tipo} ${x.tipo}`).toBeLessThanOrEqual(max);
      const c = MODULOS[x.tipo].cantidad;
      if (c) expect(x.cantidad! >= c.limites[0] && x.cantidad! <= c.limites[1], `${x.tipo} ${x.cantidad}`).toBe(true);
      else expect(x.cantidad).toBeUndefined();
    }
    expect(largoDe(d, f), `${d.tipo} ${f}`).toBeGreaterThanOrEqual(def.largo[0]);
    expect(largoDe(d, f), `${d.tipo} ${f}`).toBeLessThanOrEqual(def.largo[1]);
  }
}

describe('los muebles y sus modelos listos', () => {
  it('son los que pidió Tania, con 2 a 4 modelos cada uno', () => {
    expect(TIPOS).toEqual([
      'cocina-lineal', 'cocina-l', 'cocina-u', 'cocina-paralela', 'cocina-peninsula', 'cocina-isla', 'torre-despensa',
      'closet', 'walk-in', 'escritorio', 'mueble-tv', 'repisas', 'recibidor',
    ]);
    for (const m of MUEBLES) expect([2, 3, 4]).toContain(m.modelos.length);
  });

  it('cada modelo se puede fabricar y queda igual al revisarlo', () => {
    for (const m of MUEBLES) {
      for (const x of m.modelos) {
        const d = nuevoDiseno(m.clave, x.clave);
        fabricable(d);
        expect(sanear(d), x.clave).toEqual(d);
      }
    }
  });

  it('las medidas del nombre coinciden con el largo', () => {
    expect(largoDe(nuevoDiseno('cocina-lineal'), 'a')).toBe(300);
    expect(largoDe(nuevoDiseno('cocina-l'), 'a')).toBe(300);
    expect(largoDe(nuevoDiseno('cocina-l'), 'b')).toBe(200);
    expect(largoDe(nuevoDiseno('cocina-isla'), 'isla')).toBe(180);
    expect(largoDe(nuevoDiseno('closet'), 'a')).toBe(200);
    expect(largoDe(nuevoDiseno('mueble-tv', 'tv-panel'), 'a')).toBe(240);
  });

  it('al cambiar de modelo se conservan los materiales elegidos', () => {
    const d = nuevoDiseno('closet');
    d.materiales.frentes = 'verde-boreal';
    expect(nuevoDiseno('closet', 'closet-correderas', d.materiales).materiales.frentes).toBe('verde-boreal');
  });
});

describe('armar a mano', () => {
  it('nunca deja un mueble que no se pueda fabricar, se haga lo que se haga', () => {
    // Azar con semilla: siempre la misma secuencia.
    let s = 7;
    const azar = (n: number) => ((s = (s * 48271) % 2147483647), s % n);
    for (const tipo of TIPOS) {
      let d = nuevoDiseno(tipo);
      for (let paso = 0; paso < 250; paso++) {
        const filas = filasDe(d);
        const f = filas[azar(filas.length)];
        const i = azar(d.filas[f]!.length);
        const def = mueble(tipo).filas.find((x) => x.id === f)!;
        const t = def.modulos[azar(def.modulos.length)];
        const hacer = [
          () => agregar(d, f, t, i),
          () => quitar(d, f, i),
          () => mover(d, f, i, azar(2) ? 1 : -1),
          () => cambiarAncho(d, f, i, azar(260)),
          () => cambiarTipo(d, f, i, t),
          () => cambiarCantidad(d, f, i, azar(12)),
          () => cambiarArriba(d, f, i, (['aereo', 'aereo-abierto', 'campana', 'repisa', undefined] as const)[azar(5)]),
          () => ajustarLargo(d, f, azar(600)),
          () => cambiarMedida(d, 'alto', azar(400)),
          () => cambiarMedida(d, 'fondo', azar(120)),
          () => ponerOpcion(d, { enL: azar(2) === 1, barra: azar(2) === 1, panel: azar(2) === 1 }),
          () => ponerOpcion(d, { lado: azar(2) ? 'izq' : 'der' }),
          () => {
            const muros = murosVentana(d);
            return muros.length ? ponerVentana(d, muros[azar(muros.length)], azar(4) ? { desde: azar(500), ancho: azar(400), piso: azar(200), alto: azar(200) } : null) : d;
          },
        ][azar(13)];
        d = hacer();
        fabricable(d);
        expect(sanear(d)).toEqual(d);
      }
    }
  });

  it('no modifica el diseño que recibe', () => {
    const d = nuevoDiseno('cocina-lineal');
    const copia = structuredClone(d);
    agregar(d, 'a', 'cajonera', 0);
    quitar(d, 'a', 0);
    mover(d, 'a', 0, 1);
    ajustarLargo(d, 'a', 420);
    expect(d).toEqual(copia);
  });

  it('agregar pone el módulo a la derecha del elegido', () => {
    const d = agregar(nuevoDiseno('mueble-tv'), 'a', 'cajonera', 0);
    expect(d.filas.a![1].tipo).toBe('cajonera');
  });

  it('si no cabe otro módulo, no cambia nada', () => {
    let d = nuevoDiseno('escritorio');
    for (let k = 0; k < 12; k++) d = agregar(d, 'a', 'cajonera', 0);
    expect(largoDe(d, 'a')).toBeLessThanOrEqual(200);
    expect(agregar(d, 'a', 'cajonera', 0)).toBe(d);
  });

  it('un módulo no se ensancha más allá del largo máximo', () => {
    const d = ajustarLargo(nuevoDiseno('closet'), 'a', 300);
    expect(largoDe(cambiarAncho(d, 'a', 0, 100), 'a')).toBe(300);
  });

  it('mover cambia el módulo con su vecino y en la punta no hace nada', () => {
    const d = nuevoDiseno('cocina-lineal');
    const tipos = d.filas.a!.map((m) => m.tipo);
    expect(mover(d, 'a', 0, 1).filas.a!.map((m) => m.tipo)).toEqual([tipos[1], tipos[0], ...tipos.slice(2)]);
    expect(mover(d, 'a', 0, -1)).toBe(d);
  });

  it('la campana solo va sobre la cocina o la encimera, y una torre no lleva nada arriba', () => {
    const d = nuevoDiseno('cocina-lineal');
    const base = d.filas.a!.findIndex((m) => m.tipo === 'base');
    expect(cambiarArriba(d, 'a', base, 'campana')).toBe(d);
    const torre = cambiarTipo(cambiarArriba(d, 'a', base, 'aereo'), 'a', base, 'torre');
    expect(torre.filas.a![base].arriba).toBeUndefined();
  });
});

describe('ajustar al largo del muro', () => {
  it('llega justo a cualquier largo permitido, en todos los muebles', () => {
    for (const m of MUEBLES) {
      const d = nuevoDiseno(m.clave);
      for (const f of filasDe(d)) {
        const [min, max] = m.filas.find((x) => x.id === f)!.largo;
        for (let largo = min; largo <= max; largo += 7) {
          const r = ajustarLargo(d, f, largo);
          fabricable(r);
          expect(largoDe(r, f), `${m.clave} ${f} ${largo}`).toBe(largo);
        }
      }
    }
  });

  it('el refrigerador y la cocina no se estiran', () => {
    const d = ajustarLargo(nuevoDiseno('cocina-lineal'), 'a', 420);
    expect(d.filas.a!.find((m) => m.tipo === 'refrigerador')!.ancho).toBe(70);
    expect(d.filas.a!.find((m) => m.tipo === 'cocina')!.ancho).toBe(60);
  });
});

describe('revisar un diseño que llega de afuera', () => {
  const bueno = nuevoDiseno('cocina-lineal');

  it('rechaza lo que no está en los catálogos', () => {
    expect(sanear(null)).toBeNull();
    expect(sanear({ ...bueno, tipo: 'vanitorio' })).toBeNull();
    expect(sanear({ ...bueno, filas: { a: [{ tipo: '<script>', ancho: 60 }] } })).toBeNull();
    expect(sanear({ ...bueno, filas: {} })).toBeNull();
    expect(sanear({ ...bueno, materiales: { ...bueno.materiales, frentes: 'rosado' } })).toBeNull();
    expect(sanear({ ...bueno, materiales: { ...bueno.materiales, tirador: { modelo: 'x', acabado: 'y' } } })).toBeNull();
  });

  it('lleva las medidas a sus límites y bota lo que no conoce', () => {
    const d = sanear({ ...bueno, medidas: { alto: 9999, fondo: -3 }, comentario: 'hola', filas: { a: [{ tipo: 'base', ancho: 5000, nota: 'x' }] } })!;
    fabricable(d);
    expect(d.medidas.alto).toBe(240);
    expect(JSON.stringify(d)).not.toMatch(/hola|nota/);
  });

  it('los materiales por defecto existen', () => {
    expect(melamina(bueno.materiales.frentes)).toBeTruthy();
    expect(MODELOS_TIRADOR.some((m) => m.clave === bueno.materiales.tirador.modelo)).toBe(true);
  });

  it('toda clave del catálogo tiene su módulo', () => {
    for (const m of MUEBLES) for (const f of m.filas) for (const t of [...f.modulos, f.relleno]) expect(MODULOS[t], t).toBeTruthy();
    const tipos: TipoMueble[] = TIPOS;
    expect(new Set(tipos).size).toBe(MUEBLES.length);
  });
});
