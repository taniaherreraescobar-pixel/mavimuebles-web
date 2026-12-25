import { describe, expect, it } from 'vitest';
import { COMBINACIONES, camposDe, enlaceDiseno, materialesDe } from './combinaciones';
import { DISENOS_CUBIERTA, LINEAS_CUBIERTA, MODELOS_TIRADOR, ACABADOS_TIRADOR, melamina } from './materiales';
import { LIMITES } from './precios';

describe('combinaciones que se muestran en la portada', () => {
  it('solo usan materiales de la lista de Tania, con tono conocido', () => {
    for (const c of COMBINACIONES) {
      const o = c.opciones;
      for (const color of [o.color, o.colorAereos, o.colorCuerpo]) if (color) expect(melamina(color)?.hex, `${c.clave}: ${color}`).toBeTruthy();
      expect(MODELOS_TIRADOR.some((m) => m.clave === o.tirador.modelo)).toBe(true);
      expect(ACABADOS_TIRADOR.some((a) => a.clave === o.tirador.acabado)).toBe(true);
      if (c.mueble === 'cocina') {
        const linea = LINEAS_CUBIERTA.find((l) => l.clave === o.cubierta!.linea);
        expect(linea?.disenos, c.clave).toContain(o.cubierta!.diseno);
        expect(DISENOS_CUBIERTA.some((d) => d.clave === o.cubierta!.diseno)).toBe(true);
      }
    }
  });

  it('caben en las medidas del diseñador', () => {
    const dentro = (v: number | undefined, [min, max]: readonly [number, number]) => v === undefined || (v >= min && v <= max);
    for (const { mueble, opciones: o } of COMBINACIONES) {
      if (mueble === 'closet') expect(dentro(o.anchoCm, LIMITES.closet.ancho) && dentro(o.altoCm, LIMITES.closet.alto)).toBe(true);
      else expect(dentro(o.muroACm, LIMITES.cocina.muro) && dentro(o.muroBCm, LIMITES.cocina.muro)).toBe(true);
    }
  });

  it('el enlace lleva cada campo del panel con su nombre', () => {
    const c = COMBINACIONES.find((x) => x.clave === 'verde-y-roble')!;
    expect(camposDe(c)).toEqual({
      mueble: 'cocina',
      forma: 'lineal',
      muroACm: '340',
      colorCocina: 'verde-boreal',
      colorCocinaAereos: 'roble-santana',
      lineaCubierta: 'cuarzo',
      disenoCubierta: 'calacatta-soft',
      modeloTirador: 'barra-tubular',
      acabadoTirador: 'dorado-cepillado',
    });
    expect(enlaceDiseno(c)).toMatch(/^\/disena-tu-mueble\/\?mueble=cocina&/);
  });

  it('la ficha nombra los materiales como en el catálogo', () => {
    const c = COMBINACIONES.find((x) => x.clave === 'closet-olmo')!;
    expect(materialesDe(c).map((m) => `${m.parte}: ${m.nombre}`)).toEqual([
      'Puertas: Olmo Alpino',
      'Interior y costados: Blanco',
      'Manilla: Barcelona en Negro mate',
    ]);
  });
});
