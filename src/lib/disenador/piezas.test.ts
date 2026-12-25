import { describe, expect, it } from 'vitest';
import { MUEBLES } from './catalogo';
import { agregar, ajustarLargo, cambiarArriba, cambiarCantidad, cambiarMedida, type Diseno, filasDe, largoDe, nuevoDiseno, ponerOpcion } from './diseno';
import { armar, type Caja, type Pieza } from './piezas';

const modelos = MUEBLES.flatMap((m) => m.modelos.map((x) => nuevoDiseno(m.clave, x.clave)));
/** Más variantes: muros cortos y largos, alto y fondo en sus extremos. */
const variantes: Diseno[] = modelos.flatMap((d) => {
  const f = filasDe(d)[0];
  return [
    d,
    ajustarLargo(d, f, 0),
    ajustarLargo(d, f, 999),
    cambiarMedida(cambiarMedida(d, 'alto', 0), 'fondo', 0),
    cambiarMedida(cambiarMedida(d, 'alto', 999), 'fondo', 999),
    ponerOpcion(d, { enL: true, barra: true, panel: true, puertas: 'correderas', espesor: 18 }),
  ];
});
const nombre = (d: Diseno) => `${d.modelo} ${filasDe(d).map((f) => largoDe(d, f))} ${d.medidas.alto}x${d.medidas.fondo}`;
const seCruzan = (a: Caja, b: Caja, holgura = 0.05) =>
  a.x + a.w > b.x + holgura && b.x + b.w > a.x + holgura &&
  a.y + a.h > b.y + holgura && b.y + b.h > a.y + holgura &&
  a.z + a.d > b.z + holgura && b.z + b.d > a.z + holgura;
const frentes = (p: Pieza[]) => p.filter((x) => x.abre);

describe('las piezas de cualquier diseño', () => {
  it('tienen medidas reales, no se salen del mueble y no se repiten', () => {
    for (const d of variantes) {
      const { piezas, medidas } = armar(d);
      expect(piezas.length, nombre(d)).toBeGreaterThan(0);
      expect(new Set(piezas.map((p) => p.id)).size, nombre(d)).toBe(piezas.length);
      for (const p of piezas) {
        const donde = `${nombre(d)} ${p.id}`;
        expect(Math.min(p.w, p.h, p.d), donde).toBeGreaterThan(0.2);
        expect(Math.min(p.x, p.y, p.z), donde).toBeGreaterThanOrEqual(-1e-6);
        expect(p.x + p.w, donde).toBeLessThanOrEqual(medidas.ancho + 1e-6);
        expect(p.z + p.d, donde).toBeLessThanOrEqual(medidas.fondo + 1e-6);
      }
    }
  });

  it('ninguna puerta ni cajón choca con otro frente ni con el cuerpo, estando cerrado', () => {
    for (const d of variantes) {
      const { piezas } = armar(d);
      const f = frentes(piezas);
      for (const a of f) for (const b of piezas) {
        if (a === b) continue;
        // Un cajón interior va adentro del cuerpo: su frente no toca las otras piezas igual.
        expect(seCruzan(a, b), `${nombre(d)}: ${a.id} y ${b.id}`).toBe(false);
      }
    }
  });

  it('las puertas batientes no pasan de 100 cm y desde 80 van de a dos', () => {
    for (const d of variantes) for (const p of frentes(armar(d).piezas)) {
      const ancho = p.mira === 'derecha' ? p.d : p.w;
      if (p.abre === 'izq' || p.abre === 'der') expect(ancho, `${nombre(d)} ${p.id}`).toBeLessThan(80);
    }
  });

  it('cada módulo tiene su zona para tocarlo, y las zonas no se pisan', () => {
    for (const d of variantes) {
      const { zonas } = armar(d);
      for (const f of filasDe(d)) {
        expect(zonas.filter((z) => z.fila === f && z.parte === 'abajo').map((z) => z.i), nombre(d)).toEqual(d.filas[f]!.map((_, i) => i));
      }
      zonas.forEach((a, i) => zonas.slice(i + 1).forEach((b) => expect(seCruzan(a, b), `${nombre(d)}: ${a.fila}${a.i} ${b.fila}${b.i}`).toBe(false)));
    }
  });
});

describe('cocinas', () => {
  const d = nuevoDiseno('cocina-lineal');
  it('la cubierta queda a 90 cm y se corta donde va la cocina y el refrigerador', () => {
    const { piezas, equipos } = armar(d);
    const cubiertas = piezas.filter((p) => p.tipo === 'cubierta');
    expect(cubiertas).toHaveLength(2);
    for (const c of cubiertas) {
      expect(c.y + c.h).toBe(90);
      for (const e of equipos.filter((x) => x.tipo === 'cocina' || x.tipo === 'refrigerador')) expect(seCruzan(c, e)).toBe(false);
    }
    expect(equipos.map((e) => e.tipo).sort()).toEqual(['campana', 'cocina', 'lavaplatos', 'refrigerador']);
  });

  it('el lavaplatos cae dentro de su cubierta, también en L y en la isla, y nada lo tapa por debajo', () => {
    for (const x of [d, nuevoDiseno('cocina-l'), nuevoDiseno('cocina-l', 'l-torre'), nuevoDiseno('cocina-isla'), agregar(nuevoDiseno('cocina-isla', 'isla-barra'), 'isla', 'lavaplatos', 0)]) {
      const { piezas, equipos } = armar(x);
      const calados = piezas.flatMap((p) => (p.calados ?? []).map((c) => ({ p, c })));
      expect(calados.length).toBe(equipos.filter((e) => e.tipo === 'lavaplatos').length);
      expect(calados.length).toBeGreaterThan(0);
      for (const { p, c } of calados) {
        expect(c.x).toBeGreaterThan(p.x + 2);
        expect(c.x + c.w).toBeLessThan(p.x + p.w - 2);
        expect(c.z).toBeGreaterThan(p.z + 2);
        expect(c.z + c.d).toBeLessThan(p.z + p.d - 2);
        const cubeta: Caja = { ...c, y: 72, h: 14 };
        expect(piezas.filter((q) => seCruzan(q, cubeta)).map((q) => q.id)).toEqual([]);
      }
    }
  });

  it('en L el esquinero cierra los dos muros y los aéreos dan la vuelta', () => {
    const { piezas, medidas, muros } = armar(nuevoDiseno('cocina-l'));
    expect(muros).toBe('L');
    expect([medidas.ancho, medidas.fondo]).toEqual([300, 200]);
    expect(piezas.some((p) => p.id.startsWith('esq-a-puerta'))).toBe(true);
    expect(piezas.some((p) => p.id.startsWith('esq-arriba-b-puerta'))).toBe(true);
    const sinAereos = [0, 1, 2].reduce((x, i) => cambiarArriba(x, 'a', i, undefined), [0, 1].reduce((x, i) => cambiarArriba(x, 'b', i, undefined), nuevoDiseno('cocina-l')));
    expect(armar(sinAereos).piezas.some((p) => p.id.startsWith('esq-arriba'))).toBe(false);
  });

  it('la isla mira a la cocina y deja 100 cm para pasar; con barra la cubierta mide 90', () => {
    const { piezas } = armar(nuevoDiseno('cocina-isla', 'isla-barra'));
    const isla = piezas.filter((p) => p.id.startsWith('isla'));
    expect(isla.filter((p) => p.abre).every((p) => p.mira === 'atras')).toBe(true);
    const cubierta = piezas.find((p) => p.tipo === 'cubierta' && p.id.includes('isla'))!;
    expect(cubierta.d).toBe(90);
    const muro = piezas.filter((p) => p.id.startsWith('a1-'));
    expect(Math.min(...muro.map((p) => p.z)) - (cubierta.z + cubierta.d)).toBeCloseTo(100);
  });
});

describe('dormitorio, living y entrada', () => {
  it('en el clóset los cajones quedan adentro; en el walk-in van a la vista, con manilla', () => {
    const cajones = (d: Diseno) => armar(d).piezas.filter((p) => p.tipo === 'cajon');
    expect(cajones(nuevoDiseno('closet')).every((p) => p.interior)).toBe(true);
    expect(cajones(nuevoDiseno('walk-in')).length).toBeGreaterThan(0);
    expect(cajones(nuevoDiseno('walk-in')).some((p) => p.interior)).toBe(false);
  });

  it('las correderas son dos hojas que tapan todo el ancho', () => {
    const hojas = frentes(armar(nuevoDiseno('closet', 'closet-correderas')).piezas).filter((p) => p.abre?.startsWith('corre'));
    expect(hojas).toHaveLength(2);
    expect(hojas[0].x).toBe(0);
    expect(hojas[1].x + hojas[1].w).toBe(240);
    expect(hojas[0].x + hojas[0].w).toBeGreaterThan(hojas[1].x);
  });

  it('la cubierta del escritorio nunca queda más de 100 cm sin apoyo', () => {
    for (const largo of [80, 120, 160, 200]) {
      const { piezas, medidas } = armar(ajustarLargo(nuevoDiseno('escritorio'), 'a', largo));
      const apoyos = piezas.filter((p) => p.y === 0 && p.h > 60 && p.w < 3).sort((a, b) => a.x - b.x);
      expect(apoyos[0].x).toBe(0);
      expect(apoyos.at(-1)!.x + apoyos.at(-1)!.w).toBeCloseTo(medidas.ancho);
      apoyos.slice(1).forEach((p, i) => expect(p.x - apoyos[i].x - apoyos[i].w).toBeLessThanOrEqual(100));
    }
  });

  it('el panel de muro va detrás y las repisas de arriba quedan delante de él', () => {
    const { piezas } = armar(nuevoDiseno('recibidor', 'recibidor-panel'));
    const panel = piezas.find((p) => p.id === 'panel')!;
    const repisa = piezas.find((p) => p.id.includes('arriba'))!;
    expect(repisa.z + repisa.d).toBeLessThanOrEqual(panel.z + 1e-6);
  });

  it('las repisas respetan la cantidad y la separación, y no pasan de 2,3 m', () => {
    let d = cambiarCantidad(nuevoDiseno('repisas'), 'a', 0, 4);
    const y = armar(d).piezas.map((p) => p.y).sort((a, b) => a - b);
    expect(y).toHaveLength(4);
    expect(y[1] - y[0]).toBeCloseTo(35);
    d = cambiarMedida(cambiarCantidad(d, 'a', 0, 6), 'alto', 50);
    expect(Math.max(...armar(d).piezas.map((p) => p.y + p.h))).toBeLessThanOrEqual(235);
    expect(armar(d).piezas).toHaveLength(d.filas.a![0].cantidad!);
  });
});
