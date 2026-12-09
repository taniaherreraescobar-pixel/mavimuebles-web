import { describe, expect, it } from 'vitest';
import { cotizar } from '../../lib/consulta';
import { CUBIERTA_POR_DEFECTO, TIRADOR_POR_DEFECTO } from '../../lib/materiales';
import { cotizarCloset } from '../../lib/precios';
import { ajustarMedida, datosConsulta, ESTADO_INICIAL, rangoDe, textoRango } from './estado';

describe('ajustarMedida', () => {
  it('deja pasar una medida dentro del rango', () => {
    expect(ajustarMedida('Ancho', 180, [60, 300])).toEqual({ valor: 180, aviso: null });
  });

  it('lleva al máximo una medida muy grande y avisa', () => {
    expect(ajustarMedida('Ancho', 500, [60, 300])).toEqual({
      valor: 300,
      aviso: 'Ancho ajustado a 300 cm: es la medida máxima.',
    });
  });

  it('lleva al mínimo una medida muy chica o vacía y avisa', () => {
    expect(ajustarMedida('Alto', 150, [200, 260]).valor).toBe(200);
    expect(ajustarMedida('Alto', 150, [200, 260]).aviso).toBe('Alto ajustado a 200 cm: es la medida mínima.');
    expect(ajustarMedida('Alto', Number.NaN, [200, 260]).valor).toBe(200);
  });

  it('redondea a medio centímetro', () => {
    expect(ajustarMedida('Ancho', 180.26, [60, 300]).valor).toBe(180.5);
  });
});

describe('estado inicial', () => {
  it('parte con el tirador y la cubierta por defecto del catálogo', () => {
    expect(ESTADO_INICIAL.closet.tirador).toEqual(TIRADOR_POR_DEFECTO);
    expect(ESTADO_INICIAL.cocina.tirador).toEqual(TIRADOR_POR_DEFECTO);
    expect(ESTADO_INICIAL.cocina.cubierta).toEqual(CUBIERTA_POR_DEFECTO);
  });

  it('el rango inicial es el mismo de antes de los materiales nuevos', () => {
    expect(textoRango(rangoDe(ESTADO_INICIAL))).toBe('$610.000 – $740.000');
    expect(textoRango(rangoDe({ ...ESTADO_INICIAL, mueble: 'cocina' }))).toBe('$590.000 – $720.000');
  });
});

describe('rango del estado', () => {
  it('cotiza el clóset o la cocina según el mueble elegido', () => {
    expect(rangoDe(ESTADO_INICIAL)).toEqual(cotizarCloset(ESTADO_INICIAL.closet));
    const cocina = { ...ESTADO_INICIAL, mueble: 'cocina' as const };
    expect(rangoDe(cocina)).toEqual(cotizar('cocina', { ...cocina.cocina, espacios: cocina.espacios }));
  });

  it('en la cocina, quitar los espacios del refrigerador y la cocina sube el precio (son más muebles)', () => {
    const conEspacios = { ...ESTADO_INICIAL, mueble: 'cocina' as const };
    const sinEspacios = { ...conEspacios, espacios: { refrigerador: false, cocina: false } };
    expect(rangoDe(sinEspacios).min).toBeGreaterThan(rangoDe(conEspacios).min);
  });

  it('muestra el rango en pesos chilenos', () => {
    expect(textoRango({ min: 1090000, max: 1330000, ajustes: [] })).toBe('$1.090.000 – $1.330.000');
  });
});

describe('datos de la consulta', () => {
  it('arma la consulta con el mueble, sus opciones y el rango', () => {
    const d = datosConsulta(ESTADO_INICIAL, { nombre: 'Ana', comuna: 'Maipú', telefono: '9 1234 5678' }, {
      codigo: 'MV-261205-ABCD',
      fecha: '2026-12-05T12:00:00.000Z',
      origen: 'instagram',
    });
    expect(d).toMatchObject({
      codigo: 'MV-261205-ABCD',
      origen: 'instagram',
      nombre: 'Ana',
      mueble: 'closet',
      opciones: ESTADO_INICIAL.closet,
      rango: cotizarCloset(ESTADO_INICIAL.closet),
    });
  });

  it('la consulta de una cocina lleva los espacios elegidos', () => {
    const e = { ...ESTADO_INICIAL, mueble: 'cocina' as const, espacios: { refrigerador: true, cocina: false } };
    const d = datosConsulta(e, { nombre: 'Ana', comuna: 'Maipú', telefono: '9 1234 5678' }, {
      codigo: 'MV-261205-ABCD',
      fecha: '2026-12-05T12:00:00.000Z',
      origen: 'directo',
    });
    expect(d.opciones).toEqual({ ...e.cocina, espacios: { refrigerador: true, cocina: false } });
    expect(d.rango).toEqual(rangoDe(e));
  });
});
