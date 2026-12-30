import { describe, expect, it } from 'vitest';
import { MUEBLES } from './catalogo';
import {
  agregar, ajustarLargo, cambiarAncho, cambiarArriba, cambiarCantidad, cambiarMedida, cambiarRepisas, cambiarTipo, defFila, type Diseno, filasDe, largoDe, murosVentana, nuevoDiseno, ponerOpcion, ponerVentana,
} from './diseno';
import { armar, contorno, type Caja, type Pieza } from './piezas';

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
    ponerOpcion(d, { lado: d.opciones.lado === 'izq' ? 'der' : 'izq' }),
    ponerOpcion(ponerOpcion(d, { lado: d.opciones.lado === 'izq' ? 'der' : 'izq' }), { barra: !d.opciones.barra }),
    murosVentana(d).reduce((x, m) => ponerVentana(x, m, { desde: 0, ancho: 999, alto: 999 }), d),
    ponerOpcion(d, { enL: true, barra: true, panel: true, puertas: 'correderas', espesor: 18 }),
  ];
});
/** Cada módulo de ropa solo, en el clóset y en el walk-in, angosto y ancho, con lo menos y lo más que admite. */
for (const tipo of ['closet', 'walk-in'] as const) {
  for (const t of defFila(tipo, 'a').modulos) {
    const d = cambiarTipo(nuevoDiseno(tipo), 'a', 0, t);
    for (const n of [0, 99]) {
      const x = cambiarRepisas(cambiarCantidad(cambiarAncho(d, 'a', 0, n * 5), 'a', 0, n), 'a', 0, n);
      variantes.push(x, cambiarMedida(x, 'alto', 0), cambiarMedida(x, 'alto', 999), ponerOpcion(x, { puertas: 'correderas', espesor: 18 }));
    }
  }
}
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
      const ancho = p.mira === 'derecha' || p.mira === 'izquierda' ? p.d : p.w;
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
    expect(muros).toEqual({ izq: true, der: false });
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

describe('distribuciones de cocina', () => {
  const cruces = (d: Diseno) => {
    const { piezas, equipos } = armar(d);
    const cascos = piezas.filter((p) => p.tipo === 'casco' && !p.id.includes('esq'));
    return equipos.filter((x) => ['refrigerador', 'cocina'].includes(x.tipo)).flatMap((x) => cascos.filter((p) => seCruzan(p, x, 1)).map((p) => `${x.tipo} ${p.id}`));
  };

  it('la U cierra los tres muros: cada lado mira al centro y las cubiertas se tocan sin pisarse', () => {
    const d = nuevoDiseno('cocina-u');
    const { piezas, medidas, muros } = armar(d);
    expect(muros).toEqual({ izq: true, der: true });
    expect([medidas.ancho, medidas.fondo]).toEqual([largoDe(d, 'a'), Math.max(largoDe(d, 'b'), largoDe(d, 'c'))]);
    const mira = (f: string) => new Set(piezas.filter((p) => new RegExp(`^${f}\\d`).test(p.id)).map((p) => p.mira));
    expect([...mira('a'), ...mira('b'), ...mira('c')]).toEqual(['frente', 'derecha', 'izquierda']);
    const cubiertas = piezas.filter((p) => p.tipo === 'cubierta');
    cubiertas.forEach((a, i) => cubiertas.slice(i + 1).forEach((b) => expect(seCruzan(a, b), `${a.id} ${b.id}`).toBe(false)));
    // Contra el muro de la derecha.
    expect(Math.max(...piezas.filter((p) => /^c\d/.test(p.id)).map((p) => p.x + p.w))).toBeCloseTo(medidas.ancho);
    expect(piezas.some((p) => p.id.startsWith('esq-c-puerta')) && piezas.some((p) => p.id.startsWith('esq-b-puerta'))).toBe(true);
  });

  it('con dos muros enfrentados queda libre el pasillo pedido', () => {
    for (const pasillo of [90, 110, 160]) {
      const { piezas, equipos, medidas } = armar(cambiarMedida(nuevoDiseno('cocina-paralela'), 'fondo', pasillo));
      expect(medidas.ancho).toBe(120 + pasillo);
      const enMedio: Caja = { x: 60.1, w: pasillo - 0.2, y: 0, h: 145, z: 0, d: medidas.fondo };
      expect(piezas.filter((p) => seCruzan(p, enMedio)).map((p) => p.id)).toEqual([]);
      expect(equipos.filter((p) => seCruzan(p, enMedio))).toEqual([]);
    }
  });

  it('la península no lleva aéreos, tapa su espalda y con barra vuela 30 cm hacia afuera', () => {
    for (const lado of ['izq', 'der'] as const) {
      const sin = armar(ponerOpcion(ponerOpcion(nuevoDiseno('cocina-peninsula'), { lado }), { barra: false }));
      const con = armar(ponerOpcion(ponerOpcion(nuevoDiseno('cocina-peninsula'), { lado }), { barra: true }));
      const f = lado === 'izq' ? 'b' : 'c';
      expect(sin.muros).toEqual({ izq: false, der: false });
      expect(sin.piezas.some((p) => p.id.startsWith(f) && p.id.includes('arriba'))).toBe(false);
      expect(sin.piezas.some((p) => p.id.startsWith(`${f}-espalda`))).toBe(true);
      expect(con.medidas.ancho - sin.medidas.ancho).toBe(30);
      expect(con.piezas.find((p) => p.id === `cubierta-${f}1`)!.w).toBe(90);
    }
  });

  it('la esquina se puede pasar al otro lado sin perder nada, y volver', () => {
    const d = nuevoDiseno('cocina-l', 'l-ventana');
    const otro = ponerOpcion(d, { lado: 'der' });
    expect(filasDe(otro)).toEqual(['a', 'c']);
    expect(otro.filas.a).toEqual([...d.filas.a!].reverse());
    expect(otro.filas.c).toEqual([...d.filas.b!].reverse());
    expect(armar(otro).piezas).toHaveLength(armar(d).piezas.length);
    expect(ponerOpcion(otro, { lado: 'izq' })).toEqual(d);
  });

  it('en ninguna distribución un artefacto choca con un mueble', () => {
    for (const d of variantes.filter((x) => x.tipo.startsWith('cocina'))) expect(cruces(d), nombre(d)).toEqual([]);
  });
});

describe('ventanas', () => {
  it('nada colgado tapa la ventana, en ningún modelo, y los aéreos de al lado se quedan', () => {
    for (const d of variantes) {
      const { ventanas, piezas, equipos } = armar(d);
      for (const v of ventanas) {
        const largo = v.mira === 'frente' ? { ...v, z: v.z - 40, d: 40 } : { ...v, x: v.mira === 'derecha' ? 0 : v.x - 40, w: 40 };
        expect([...piezas.filter((p) => p.id.includes('arriba')), ...equipos.filter((x) => x.tipo === 'campana')].filter((p) => seCruzan(p, largo)).length, nombre(d)).toBe(0);
      }
    }
    const d = nuevoDiseno('cocina-lineal', 'lineal-ventana');
    expect(d.ventanas?.a).toBeDefined();
    expect(armar(d).piezas.some((p) => p.id.includes('arriba-puerta'))).toBe(true);
  });

  it('una ventana baja, que termina bajo los aéreos, no los quita', () => {
    const d = ponerVentana(nuevoDiseno('cocina-lineal'), 'a', { desde: 0, ancho: 100, piso: 100, alto: 45 });
    expect(armar(d).piezas.filter((p) => p.id.includes('arriba'))).toHaveLength(armar(nuevoDiseno('cocina-lineal')).piezas.filter((p) => p.id.includes('arriba')).length);
  });

  it('se queda dentro de su muro aunque el muro se achique, y se va con su muro', () => {
    let d = ponerVentana(nuevoDiseno('cocina-l'), 'b', { desde: 100, ancho: 90 });
    d = ajustarLargo(d, 'b', 130);
    const v = d.ventanas!.b!;
    expect(v.desde + v.ancho).toBeLessThanOrEqual(largoDe(d, 'b'));
    expect(ponerVentana(d, 'b', null).ventanas).toBeUndefined();
    // Un clóset no tiene ventanas.
    expect(murosVentana(nuevoDiseno('closet'))).toEqual([]);
  });

  it('parte sobre el lavaplatos', () => {
    const d = ponerVentana(nuevoDiseno('cocina-lineal'), 'a', {});
    expect(d.ventanas!.a).toMatchObject({ desde: 45, ancho: 80 });
  });
});

describe('dormitorio, living y entrada', () => {
  it('en el clóset los cajones quedan adentro; en el walk-in van a la vista, con manilla', () => {
    const cajones = (d: Diseno) => armar(d).piezas.filter((p) => p.tipo === 'cajon');
    expect(cajones(nuevoDiseno('closet')).every((p) => p.interior)).toBe(true);
    expect(cajones(nuevoDiseno('walk-in')).length).toBeGreaterThan(0);
    expect(cajones(nuevoDiseno('walk-in')).some((p) => p.interior)).toBe(false);
  });

  const conModulo = (tipo: 'closet' | 'walk-in', t: 'doble-barra' | 'cajones-repisas' | 'tv') =>
    cambiarTipo({ ...nuevoDiseno(tipo), filas: { a: [{ tipo: 'colgador', ancho: 100 }] } }, 'a', 0, t);

  it('la doble barra deja al menos 75 cm para colgar en cada una', () => {
    for (const alto of [200, 240, 260]) {
      const { piezas } = armar(cambiarMedida(conModulo('closet', 'doble-barra'), 'alto', alto));
      const [abajo, arriba] = piezas.filter((p) => p.tipo === 'barra').map((p) => p.y).sort((a, b) => a - b);
      expect(arriba - abajo, `${alto}`).toBeGreaterThanOrEqual(75);
      expect(abajo - 10, `${alto}`).toBeGreaterThanOrEqual(75);
    }
  });

  it('cajones y repisas: los cajones abajo, y arriba las repisas pedidas con al menos 18 cm entre ellas', () => {
    for (const [cajones, repisas] of [[1, 6], [3, 4], [6, 99]]) {
      for (const alto of [200, 260]) {
        const d = cambiarMedida(cambiarRepisas(cambiarCantidad(conModulo('closet', 'cajones-repisas'), 'a', 0, cajones), 'a', 0, repisas), 'alto', alto);
        const { piezas } = armar(d);
        const c = piezas.filter((p) => p.tipo === 'cajon');
        const r = piezas.filter((p) => p.tipo === 'repisa').sort((a, b) => a.y - b.y);
        expect(c).toHaveLength(cajones);
        expect(r).toHaveLength(d.filas.a![0].repisas! + 1); // la que tapa los cajones
        expect(r[0].y).toBeGreaterThanOrEqual(Math.max(...c.map((p) => p.y + p.h)) - 0.01);
        const cortes = [...r.map((p) => p.y), alto];
        cortes.slice(1).forEach((y, i) => expect(y - cortes[i], `${cajones} ${repisas} ${alto}`).toBeGreaterThanOrEqual(18));
      }
    }
  });

  it('el espacio para TV queda a la vista, con la tele adentro, cajones abajo y altillo con puertas', () => {
    for (const ancho of [80, 120, 140]) for (const cajones of [1, 4]) for (const alto of [200, 260]) {
      const d = cambiarMedida(cambiarCantidad(cambiarAncho(conModulo('closet', 'tv'), 'a', 0, ancho), 'a', 0, cajones), 'alto', alto);
      const { piezas, equipos } = armar(d);
      const donde = `${ancho} ${cajones} ${alto}`;
      const [tv] = equipos;
      expect(equipos.map((x) => x.tipo), donde).toEqual(['tv']);
      expect(tv.w, donde).toBeGreaterThan(55);
      expect(piezas.filter((p) => seCruzan(p, tv)).map((p) => p.id), donde).toEqual([]);
      // Nada la tapa por delante.
      const adelante: Caja = { ...tv, z: 0, d: tv.z };
      expect(piezas.filter((p) => seCruzan(p, adelante)).map((p) => p.id), donde).toEqual([]);
      expect(piezas.filter((p) => p.tipo === 'cajon'), donde).toHaveLength(cajones * (ancho >= 90 ? 2 : 1));
      expect(piezas.filter((p) => p.tipo === 'cajon').some((p) => p.interior), donde).toBe(false);
      const puertas = piezas.filter((p) => p.tipo === 'puerta');
      expect(puertas, donde).toHaveLength(2);
      expect(Math.min(...puertas.map((p) => p.h)), donde).toBeGreaterThanOrEqual(30);
    }
    // Con correderas las hojas tapan todo: el nicho queda adentro. En el walk-in no hay puertas.
    const correderas = armar(ponerOpcion(conModulo('closet', 'tv'), { puertas: 'correderas' })).piezas;
    expect(correderas.filter((p) => p.tipo === 'puerta')).toHaveLength(2);
    expect(correderas.filter((p) => p.tipo === 'cajon').every((p) => p.interior)).toBe(true);
    expect(armar(conModulo('walk-in', 'tv')).piezas.filter((p) => p.tipo === 'puerta')).toHaveLength(0);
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

describe('contorno', () => {
  it('la línea de medidas dice el mismo largo que puso la persona, también con barra o refrigerador en la punta', () => {
    for (const d of variantes.filter((x) => x.tipo !== 'cocina-paralela')) {
      const { x } = contorno(armar(d));
      expect(Math.abs(x[1] - x[0] - largoDe(d, 'a')), nombre(d)).toBeLessThan(1);
    }
  });
});
