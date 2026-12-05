import { describe, expect, it } from 'vitest';
import {
  codigoConsulta,
  mensajeWhatsApp,
  normalizarTelefono,
  origenDesdeUrl,
  validarConsulta,
  type Consulta,
} from './consulta';

const consultaCloset: Consulta = {
  codigo: 'MV-261205-AB12',
  fecha: '2026-12-05T15:00:00.000Z',
  origen: 'instagram',
  nombre: 'Carolina',
  telefono: '+56933889061',
  comuna: 'Puente Alto',
  mueble: 'closet',
  opciones: {
    anchoCm: 200,
    altoCm: 240,
    fondoCm: 55,
    puertas: 'batientes',
    cajones: 2,
    color: 'blanco',
    espesor: 15,
  },
  rango: { min: 540000, max: 660000, ajustes: [] },
};

describe('normalizarTelefono', () => {
  it('acepta celulares chilenos escritos de distintas formas', () => {
    for (const t of ['9 3388 9061', '+56 9 3388-9061', '933889061', '56933889061', '(+56) 9 3388 9061']) {
      expect(normalizarTelefono(t)).toBe('+56933889061');
    }
  });

  it('rechaza números que no son celulares chilenos', () => {
    for (const t of ['12345', '', '2 2345 6789', '9 3388 90611', 'hola']) {
      expect(normalizarTelefono(t)).toBeNull();
    }
  });
});

describe('codigoConsulta', () => {
  it('usa la fecha de Chile y 4 caracteres', () => {
    expect(codigoConsulta(new Date('2026-12-05T12:00:00-03:00'))).toMatch(/^MV-261205-[A-Z0-9]{4}$/);
  });

  it('a las 23:30 de Chile sigue siendo el mismo día', () => {
    expect(codigoConsulta(new Date('2026-12-05T23:30:00-03:00'))).toMatch(/^MV-261205-/);
  });
});

describe('origenDesdeUrl', () => {
  it('lee utm_source', () => {
    expect(origenDesdeUrl(new URL('https://x.app/?utm_source=instagram'))).toBe('instagram');
    expect(origenDesdeUrl(new URL('https://x.app/?utm_source=Marketplace'))).toBe('marketplace');
  });

  it('sin utm_source es directo', () => {
    expect(origenDesdeUrl(new URL('https://x.app/'))).toBe('directo');
  });
});

describe('validarConsulta', () => {
  it('acepta una consulta completa y normaliza el teléfono', () => {
    const r = validarConsulta({ ...consultaCloset, telefono: '9 3388 9061' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.consulta.telefono).toBe('+56933889061');
  });

  it('rechaza si falta el nombre, la comuna o un teléfono válido', () => {
    expect(validarConsulta({ ...consultaCloset, nombre: '  ' }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, comuna: '' }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, telefono: '123' }).ok).toBe(false);
  });

  it('explica el error en palabras simples', () => {
    const r = validarConsulta({ ...consultaCloset, telefono: '123' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/celular/);
  });

  it('rechaza cuerpos que no son una consulta', () => {
    expect(validarConsulta(null).ok).toBe(false);
    expect(validarConsulta('hola').ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, mueble: 'mesa' }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, rango: { min: Number.NaN, max: 1, ajustes: [] } }).ok).toBe(false);
  });
});

describe('mensajeWhatsApp', () => {
  it('arma el pedido de un clóset', () => {
    const m = mensajeWhatsApp(consultaCloset);
    expect(m).toContain('Clóset');
    expect(m).toContain('200 × 240 × 55 cm');
    expect(m).toContain('$540.000 – $660.000');
    expect(m).toContain('MV-261205-AB12');
    expect(m).toContain('Comuna: Puente Alto');
  });

  it('arma el pedido de una cocina en L', () => {
    const m = mensajeWhatsApp({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { forma: 'L', muroACm: 300, muroBCm: 200, aereos: true, color: 'gris-humo', cubierta: 'postformada' },
    });
    expect(m).toContain('Cocina en L');
    expect(m).toContain('300 cm + 200 cm');
    expect(m).toContain('Gris humo');
  });
});
