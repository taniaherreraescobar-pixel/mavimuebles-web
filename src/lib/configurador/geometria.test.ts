import { describe, expect, it } from 'vitest';
import type { OpcionesCloset, OpcionesCocina } from '../precios';
import { ALTO_CAJON, anchosCuerpos, piezasCloset, TRASLAPE_CORREDERAS, ZOCALO } from './closet';
import { ALTO_BASE, ALTO_SUPERIOR_AEREO, anchosModulos, huecosCocina, piezasCocina } from './cocina';
import type { Pieza } from './pieza';
import { CUBIERTA_POR_DEFECTO, TIRADOR_POR_DEFECTO } from '../materiales';

const EPS = 1e-6;

const closet: OpcionesCloset = {
  anchoCm: 200,
  altoCm: 240,
  fondoCm: 60,
  puertas: 'batientes',
  cajones: 0,
  color: 'blanco',
  espesor: 15,
  tirador: TIRADOR_POR_DEFECTO,
};

const cocina: OpcionesCocina = {
  forma: 'lineal',
  muroACm: 300,
  muroBCm: 200,
  aereos: true,
  color: 'blanco',
  cubierta: CUBIERTA_POR_DEFECTO,
  tirador: TIRADOR_POR_DEFECTO,
};

const de = (piezas: Pieza[], tipo: Pieza['tipo']) => piezas.filter((p) => p.tipo === tipo);

function seCruzan(a: Pieza, b: Pieza): boolean {
  return (
    a.x < b.x + b.w - EPS &&
    b.x < a.x + a.w - EPS &&
    a.y < b.y + b.h - EPS &&
    b.y < a.y + a.h - EPS &&
    a.z < b.z + b.d - EPS &&
    b.z < a.z + a.d - EPS
  );
}

function revisarVolumen(piezas: Pieza[], ancho: number, alto: number, fondo: number) {
  for (const p of piezas) {
    expect(p.w, p.id).toBeGreaterThan(0);
    expect(p.h, p.id).toBeGreaterThan(0);
    expect(p.d, p.id).toBeGreaterThan(0);
    expect(p.x, p.id).toBeGreaterThanOrEqual(-EPS);
    expect(p.y, p.id).toBeGreaterThanOrEqual(-EPS);
    expect(p.z, p.id).toBeGreaterThanOrEqual(-EPS);
    expect(p.x + p.w, p.id).toBeLessThanOrEqual(ancho + EPS);
    expect(p.y + p.h, p.id).toBeLessThanOrEqual(alto + EPS);
    expect(p.z + p.d, p.id).toBeLessThanOrEqual(fondo + EPS);
  }
}

function revisarCruces(piezas: Pieza[]) {
  const cruces: string[] = [];
  for (let i = 0; i < piezas.length; i++) {
    for (let j = i + 1; j < piezas.length; j++) {
      if (seCruzan(piezas[i], piezas[j])) cruces.push(`${piezas[i].id} × ${piezas[j].id}`);
    }
  }
  expect(cruces).toEqual([]);
}

function cajaDe(piezas: Pieza[]) {
  const x = Math.min(...piezas.map((p) => p.x));
  const z = Math.min(...piezas.map((p) => p.z));
  return {
    x,
    z,
    w: Math.max(...piezas.map((p) => p.x + p.w)) - x,
    d: Math.max(...piezas.map((p) => p.z + p.d)) - z,
  };
}

describe('clóset: cuerpos', () => {
  it('reparte el ancho en cuerpos de hasta 100 cm', () => {
    expect(anchosCuerpos(200)).toEqual([100, 100]);
    expect(anchosCuerpos(300)).toEqual([100, 100, 100]);
    expect(anchosCuerpos(90)).toEqual([90]);
  });

  it('con un ancho que no calza, los cuerpos son iguales y suman el ancho', () => {
    const anchos = anchosCuerpos(250);
    expect(anchos).toHaveLength(3);
    expect(anchos.reduce((a, b) => a + b, 0)).toBeCloseTo(250);
    for (const a of anchos) expect(a).toBeCloseTo(250 / 3);
  });

  it('arma un casco por cuerpo, con el ancho de su cuerpo', () => {
    const techos = piezasCloset(closet).filter((p) => p.id.endsWith('-techo'));
    expect(techos).toHaveLength(2);
    const laterales = piezasCloset({ ...closet, anchoCm: 300 }).filter((p) => p.id.endsWith('-lateral-izq'));
    expect(laterales.map((p) => p.x)).toEqual([0, 100, 200]);
  });
});

describe('clóset: puertas', () => {
  it('pone 2 puertas batientes en cuerpos de 80 cm o más', () => {
    expect(de(piezasCloset(closet), 'puerta')).toHaveLength(4);
    expect(de(piezasCloset({ ...closet, anchoCm: 90 }), 'puerta')).toHaveLength(2);
  });

  it('pone 1 puerta batiente en cuerpos de menos de 80 cm', () => {
    expect(de(piezasCloset({ ...closet, anchoCm: 70 }), 'puerta')).toHaveLength(1);
    expect(de(piezasCloset({ ...closet, anchoCm: 120 }), 'puerta')).toHaveLength(2);
  });

  it('las batientes de un mismo cuerpo abren hacia lados opuestos', () => {
    const puertas = de(piezasCloset({ ...closet, anchoCm: 90 }), 'puerta').sort((a, b) => a.x - b.x);
    expect(puertas.map((p) => p.abre)).toEqual(['izq', 'der']);
  });

  it('con correderas son 2 hojas que se traslapan 4 cm, en rieles distintos', () => {
    const hojas = de(piezasCloset({ ...closet, puertas: 'correderas' }), 'puerta').sort((a, b) => a.x - b.x);
    expect(hojas).toHaveLength(2);
    expect(hojas.every((h) => h.abre === 'corre')).toBe(true);
    const [izq, der] = hojas;
    expect(izq.x + izq.w - der.x).toBeCloseTo(TRASLAPE_CORREDERAS);
    expect(TRASLAPE_CORREDERAS).toBe(4);
    expect(izq.x).toBeCloseTo(0);
    expect(der.x + der.w).toBeCloseTo(200);
    const mismoRiel = izq.z < der.z + der.d && der.z < izq.z + izq.d;
    expect(mismoRiel).toBe(false);
  });
});

describe('clóset: cajones', () => {
  it('apila los cajones desde el zócalo, en el primer cuerpo', () => {
    const piezas = piezasCloset({ ...closet, cajones: 3 });
    const cajones = de(piezas, 'cajon').sort((a, b) => a.y - b.y);
    expect(cajones).toHaveLength(3);
    expect(ZOCALO).toBe(10);
    expect(cajones[0].y).toBeCloseTo(ZOCALO + 1.5);
    for (let i = 1; i < cajones.length; i++) {
      expect(cajones[i].y).toBeCloseTo(cajones[i - 1].y + cajones[i - 1].h);
    }
    for (const c of cajones) {
      expect(c.h).toBe(ALTO_CAJON);
      expect(c.abre).toBe('tira');
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(100);
    }
  });

  it('sin cajones no hay cajones', () => {
    expect(de(piezasCloset(closet), 'cajon')).toHaveLength(0);
  });

  it('cada cuerpo tiene repisa y barra; el de los cajones pierde la barra si no queda espacio para colgar', () => {
    const conPocos = piezasCloset({ ...closet, cajones: 2 });
    expect(de(conPocos, 'barra')).toHaveLength(2);
    expect(de(conPocos, 'repisa').length).toBeGreaterThanOrEqual(3);
    const conMuchos = piezasCloset({ ...closet, cajones: 6, altoCm: 200 });
    expect(de(conMuchos, 'barra')).toHaveLength(1);
  });
});

describe('clóset: volumen', () => {
  const combinaciones: OpcionesCloset[] = [];
  for (const anchoCm of [60, 90, 155, 200, 250, 300])
    for (const altoCm of [200, 260])
      for (const fondoCm of [55, 60])
        for (const puertas of ['batientes', 'correderas'] as const)
          for (const cajones of [0, 6])
            for (const espesor of [15, 18] as const)
              combinaciones.push({ ...closet, anchoCm, altoCm, fondoCm, puertas, cajones, espesor });

  it('ninguna pieza se sale del volumen del clóset', () => {
    for (const o of combinaciones) revisarVolumen(piezasCloset(o), o.anchoCm, o.altoCm, o.fondoCm);
  });

  it('ninguna pieza se cruza con otra', () => {
    for (const o of combinaciones) revisarCruces(piezasCloset(o));
  });

  it('cada pieza tiene un id único', () => {
    for (const o of combinaciones) {
      const ids = piezasCloset(o).map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('usa las medidas permitidas cuando llegan fuera de rango', () => {
    revisarVolumen(piezasCloset({ ...closet, anchoCm: 500, altoCm: 100, fondoCm: 90, cajones: 20 }), 300, 200, 60);
    expect(de(piezasCloset({ ...closet, cajones: 20 }), 'cajon')).toHaveLength(6);
  });
});

describe('cocina: módulos', () => {
  it('reparte el largo en módulos de 60', () => {
    expect(anchosModulos(300)).toEqual([60, 60, 60, 60, 60]);
  });

  it('el sobrante va en un módulo de relleno de 15 cm o más', () => {
    expect(anchosModulos(320)).toEqual([60, 60, 60, 60, 60, 20]);
    expect(anchosModulos(310)).toEqual([60, 60, 60, 60, 70]);
    for (let largo = 15; largo <= 450; largo += 0.5) {
      const anchos = anchosModulos(largo);
      expect(anchos.reduce((a, b) => a + b, 0)).toBeCloseTo(largo);
      const distintos = anchos.filter((a) => a !== 60);
      expect(distintos.length).toBeLessThanOrEqual(1);
      for (const a of distintos) expect(a).toBeGreaterThanOrEqual(15);
    }
  });

  it('una cocina lineal de 300 tiene 5 módulos bajos de 60 y una cubierta de 300 × 60 × 3', () => {
    const piezas = piezasCocina(cocina);
    const izquierdos = piezas.filter((p) => /^bajo-a\d+-lateral-izq$/.test(p.id));
    expect(izquierdos).toHaveLength(5);
    const derechos = piezas.filter((p) => /^bajo-a\d+-lateral-der$/.test(p.id));
    const anchos = izquierdos.map((izq, i) => derechos[i].x + derechos[i].w - izq.x);
    for (const a of anchos) expect(a).toBeCloseTo(60);

    const cubiertas = de(piezas, 'cubierta');
    expect(cubiertas).toHaveLength(1);
    expect(cubiertas[0]).toMatchObject({ x: 0, w: 300, d: 60, h: 3, y: ALTO_BASE - 3 });
    expect(piezas.some((p) => p.id.startsWith('esquinero'))).toBe(false);
  });

  it('en L agrega un módulo esquinero de 90 × 90 en la esquina', () => {
    const piezas = piezasCocina({ ...cocina, forma: 'L' });
    const esquinero = piezas.filter((p) => p.id.startsWith('esquinero') && p.y < ALTO_BASE);
    expect(esquinero.length).toBeGreaterThan(0);
    const caja = cajaDe(esquinero);
    expect(caja.w).toBeCloseTo(90);
    expect(caja.d).toBeCloseTo(90);
    expect(caja.x).toBeCloseTo(0);
    expect(caja.z + caja.d).toBeCloseTo(200);
  });

  it('en L la cubierta cubre los dos muros', () => {
    const cubiertas = de(piezasCocina({ ...cocina, forma: 'L' }), 'cubierta');
    const largoTotal = cubiertas.reduce((s, c) => s + Math.max(c.w, c.d), 0);
    expect(largoTotal).toBeCloseTo(300 + 200 - 60);
  });

  it('sin aéreos no hay nada sobre la cubierta', () => {
    const piezas = piezasCocina({ ...cocina, aereos: false });
    expect(piezas.every((p) => p.y + p.h <= ALTO_BASE + EPS)).toBe(true);
    const conAereos = piezasCocina(cocina);
    expect(conAereos.some((p) => p.y >= ALTO_BASE && p.tipo === 'puerta')).toBe(true);
  });
});

describe('cocina: zócalo', () => {
  it('corre parejo de punta a punta; solo los costados de los extremos llegan al piso', () => {
    const piezas = piezasCocina(cocina);
    const zocalos = de(piezas, 'zocalo').sort((a, b) => a.x - b.x);
    for (let i = 1; i < zocalos.length; i++) expect(zocalos[i].x).toBeCloseTo(zocalos[i - 1].x + zocalos[i - 1].w);
    const alPiso = piezas.filter((p) => p.tipo === 'casco' && p.y === 0).map((p) => p.id);
    expect(alPiso).toEqual(['bajo-a1-lateral-izq', 'bajo-a5-lateral-der']);
  });

  it('en L no baja ningún costado en la esquina', () => {
    const alPiso = piezasCocina({ ...cocina, forma: 'L' }).filter((p) => p.tipo === 'casco' && p.y === 0);
    expect(alPiso.map((p) => p.id).filter((id) => id.startsWith('esquinero'))).toEqual([]);
    expect(alPiso).toHaveLength(2);
  });
});

describe('cocina: espacio para refrigerador y cocina', () => {
  it('deja 70 cm libres al final del muro para el refrigerador', () => {
    const piezas = piezasCocina(cocina, { refrigerador: true });
    const hueco: Pieza = { id: 'hueco', tipo: 'casco', x: 230, y: 0, z: 0, w: 70, h: ALTO_SUPERIOR_AEREO, d: 60 };
    expect(piezas.filter((p) => seCruzan(p, hueco)).map((p) => p.id)).toEqual([]);
    const largoCubierta = de(piezas, 'cubierta').reduce((s, c) => s + c.w, 0);
    expect(largoCubierta).toBeCloseTo(230);
  });

  it('deja 60 cm libres para la cocina, sin cubierta encima', () => {
    const piezas = piezasCocina(cocina, { refrigerador: true, cocina: true });
    const bajos = piezas.filter((p) => p.y < ALTO_BASE);
    const libre = (x: number) =>
      !bajos.some((p) => p.x < x + 60 - EPS && x < p.x + p.w - EPS);
    const hayHueco = [0, 30, 60, 90, 120, 150].some(libre);
    expect(hayHueco).toBe(true);
    expect(de(piezas, 'cubierta')).toHaveLength(2);
  });

  it('si el muro es muy corto, no deja huecos', () => {
    const piezas = piezasCocina({ ...cocina, muroACm: 120 }, { refrigerador: true, cocina: true });
    expect(de(piezas, 'cubierta')[0].w).toBeCloseTo(120);
  });
});

describe('cocina: huecos para mostrar', () => {
  it('ubica el refrigerador y la cocina donde quedaron libres', () => {
    const huecos = huecosCocina(cocina, { refrigerador: true, cocina: true });
    expect(huecos.map((h) => [h.tipo, h.x, h.w])).toEqual([
      ['cocina', 60, 60],
      ['refrigerador', 230, 70],
    ]);
    for (const h of huecos) {
      expect(h.z).toBe(0);
      expect(h.d).toBe(60);
    }
  });

  it('no hay huecos si no se piden o si el muro es corto', () => {
    expect(huecosCocina(cocina)).toEqual([]);
    expect(huecosCocina({ ...cocina, muroACm: 120 }, { refrigerador: true, cocina: true })).toEqual([]);
  });

  it('ningún mueble se cruza con un hueco', () => {
    for (const forma of ['lineal', 'L'] as const) {
      for (const muroACm of [185, 300, 450]) {
        const o = { ...cocina, forma, muroACm };
        const espacios = { refrigerador: true, cocina: true };
        const piezas = piezasCocina(o, espacios);
        for (const h of huecosCocina(o, espacios)) {
          const { tipo, ...medidas } = h;
          const caja: Pieza = { ...medidas, id: tipo, tipo: 'casco' };
          expect(piezas.filter((p) => seCruzan(p, caja)).map((p) => p.id)).toEqual([]);
        }
      }
    }
  });
});

describe('cocina: volumen', () => {
  const casos: { o: OpcionesCocina; refrigerador: boolean; cocina: boolean }[] = [];
  for (const forma of ['lineal', 'L'] as const)
    for (const muroACm of [120, 185, 300, 450])
      for (const muroBCm of [120, 260, 450])
        for (const aereos of [true, false])
          for (const huecos of [true, false])
            casos.push({ o: { ...cocina, forma, muroACm, muroBCm, aereos }, refrigerador: huecos, cocina: huecos });

  it('ninguna pieza se sale del volumen de la cocina', () => {
    for (const { o, ...espacios } of casos) {
      const fondo = o.forma === 'L' ? o.muroBCm : 60;
      revisarVolumen(piezasCocina(o, espacios), o.muroACm, ALTO_SUPERIOR_AEREO, fondo);
    }
  });

  it('ninguna pieza se cruza con otra', () => {
    for (const { o, ...espacios } of casos) revisarCruces(piezasCocina(o, espacios));
  });

  it('cada pieza tiene un id único', () => {
    for (const { o, ...espacios } of casos) {
      const ids = piezasCocina(o, espacios).map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('usa las medidas permitidas cuando llegan fuera de rango', () => {
    revisarVolumen(piezasCocina({ ...cocina, muroACm: 900 }), 450, ALTO_SUPERIOR_AEREO, 60);
  });
});

describe('clóset: zócalo', () => {
  it('corre parejo de punta a punta: solo los costados de los extremos llegan al piso', () => {
    for (const anchoCm of [80, 200, 280, 300]) {
      const piezas = piezasCloset({ ...closet, anchoCm });
      const alPiso = piezas.filter((p) => p.tipo === 'casco' && p.y < EPS).sort((a, b) => a.x - b.x);
      expect(alPiso).toHaveLength(2);
      expect(alPiso[0].x).toBeCloseTo(0);
      expect(alPiso[1].x + alPiso[1].w).toBeCloseTo(anchoCm);
      const zocalos = piezas.filter((p) => p.tipo === 'zocalo').sort((a, b) => a.x - b.x);
      expect(zocalos[0].x).toBeCloseTo(alPiso[0].w);
      for (let i = 1; i < zocalos.length; i++) expect(zocalos[i].x).toBeCloseTo(zocalos[i - 1].x + zocalos[i - 1].w);
      const ultimo = zocalos.at(-1)!;
      expect(ultimo.x + ultimo.w).toBeCloseTo(anchoCm - alPiso[1].w);
    }
  });
});
