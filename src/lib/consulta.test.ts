import { describe, expect, it } from 'vitest';
import {
  codigoConsulta,
  cotizar,
  mensajeWhatsApp,
  normalizarTelefono,
  origenDesdeUrl,
  validarConsulta,
  type Consulta,
} from './consulta';
import { AVISO_PRECIO } from './contacto';
import { CUBIERTA_POR_DEFECTO } from './materiales';
import type { OpcionesCocina } from './precios';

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
    tirador: { modelo: 'barra-tubular', acabado: 'acero-inoxidable' },
  },
  rango: { min: 540000, max: 660000, ajustes: [] },
};

const opcionesCocina: OpcionesCocina = {
  forma: 'lineal',
  muroACm: 300,
  muroBCm: 200,
  aereos: true,
  color: 'blanco',
  cubierta: CUBIERTA_POR_DEFECTO,
  tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' },
  espacios: { refrigerador: true, cocina: true },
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
  });

  it('rechaza opciones vacías, inventadas o que no son del mueble elegido', () => {
    expect(validarConsulta({ ...consultaCloset, opciones: {} }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, color: 'Llama al 9 1111 1111' } }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, puertas: 'plegables' } }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, tirador: 'oro' } }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, anchoCm: 'mucho' } }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, mueble: 'cocina' }).ok).toBe(false);
    expect(validarConsulta({ ...consultaCloset, mueble: 'cocina', opciones: { ...opcionesCocina, cubierta: 'oro' } }).ok).toBe(false);
  });

  it('solo deja pasar las opciones conocidas y lleva las medidas a sus límites', () => {
    const r = validarConsulta({
      ...consultaCloset,
      opciones: { ...consultaCloset.opciones, anchoCm: 500, cajones: 2.4, nota: 'texto suelto' },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.consulta.opciones).toEqual({ ...consultaCloset.opciones, anchoCm: 300, cajones: 2 });
  });

  it('recalcula el rango: no confía en el que manda el navegador', () => {
    const r = validarConsulta({ ...consultaCloset, rango: { min: 1, max: 2, ajustes: ['x'] } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.consulta.rango).toEqual(cotizar('closet', consultaCloset.opciones));
    const sinRango = validarConsulta({ ...consultaCloset, rango: undefined });
    expect(sinRango.ok).toBe(true);
  });

  it('traduce un color antiguo a su reemplazo y el mensaje dice el nombre nuevo', () => {
    const r = validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, color: 'gris-humo' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.consulta.opciones.color).toBe('aluminio');
    expect(mensajeWhatsApp(r.consulta)).toContain('Color: Aluminio');
    const n = validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, color: 'nogal' } });
    expect(n.ok && mensajeWhatsApp(n.consulta)).toContain('Color: Nogal Amazónico');
    const cocina = validarConsulta({ ...consultaCloset, mueble: 'cocina', opciones: { ...opcionesCocina, color: 'cemento' } });
    expect(cocina.ok && cocina.consulta.opciones.color).toBe('pacifico');
  });

  it('una cubierta con un diseño de otra línea queda con el primero de su línea', () => {
    const r = validarConsulta({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, cubierta: { linea: 'fintop-xtrim-13', diseno: 'hickory-frida' } },
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.consulta.opciones).toMatchObject({ cubierta: { linea: 'fintop-xtrim-13', diseno: 'lecer' } });
  });

  it('una melamina, un modelo o una terminación que no existen se rechazan', () => {
    const error = 'Faltan las medidas o las terminaciones del mueble.';
    const con = (cambio: object) => validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, ...cambio } });
    expect(con({ color: 'rosado' })).toEqual({ ok: false, error });
    expect(con({ tirador: { modelo: 'inventado', acabado: 'cobre' } })).toEqual({ ok: false, error });
    expect(con({ tirador: { modelo: 'arco', acabado: 'oro' } })).toEqual({ ok: false, error });
  });

  it('una consulta con las claves de antes se acepta y queda con las nuevas', () => {
    const r = validarConsulta({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, color: 'grafito', cubierta: 'cuarzo-referencial', tirador: 'sin-tirador' },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.consulta.opciones).toMatchObject({
      color: 'gris-grafito',
      cubierta: { linea: 'cuarzo', diseno: 'blanco-absoluto' },
      tirador: { modelo: 'tirador-oculto', acabado: 'negro-mate' },
    });
  });

  it('acepta una cocina con sus espacios', () => {
    const r = validarConsulta({ ...consultaCloset, mueble: 'cocina', opciones: opcionesCocina });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.consulta.opciones).toEqual(opcionesCocina);
  });
});

describe('cotizar', () => {
  it('en la cocina descuenta los espacios que caben en el muro', () => {
    const conEspacios = cotizar('cocina', opcionesCocina);
    const sinEspacios = cotizar('cocina', { ...opcionesCocina, espacios: { refrigerador: false, cocina: false } });
    const muroCorto = cotizar('cocina', { ...opcionesCocina, muroACm: 170, espacios: { refrigerador: false, cocina: false } });
    expect(conEspacios).toEqual(muroCorto);
    expect(conEspacios.min).toBeLessThan(sinEspacios.min);
  });

  it('un espacio que no cabe no se descuenta', () => {
    const corto = { ...opcionesCocina, muroACm: 120, espacios: { refrigerador: true, cocina: true } };
    expect(cotizar('cocina', corto)).toEqual(cotizar('cocina', { ...corto, espacios: { refrigerador: false, cocina: false } }));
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
    expect(m).toContain('Tiradores: Barra tubular en Acero inoxidable');
  });

  it('arma el pedido de una cocina en L', () => {
    const m = mensajeWhatsApp({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, forma: 'L', color: 'pacifico' },
    });
    expect(m).toContain('Cocina en L');
    expect(m).toContain('300 cm + 200 cm');
    expect(m).toContain('Color: Pacífico');
    // En L, con la esquina y el refrigerador, al muro de 300 cm no le cabe además la cocina.
    expect(m).toContain('Con espacio para refrigerador\n');
    expect(m).toContain('Tiradores: Barra tubular en Negro mate');
  });

  it('nombra la melamina, la cubierta con su línea y el tirador con su terminación, junto al aviso de precio', () => {
    const m = mensajeWhatsApp({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, color: 'roble-santana', cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' } },
    });
    expect(m).toContain('Color: Roble Santana');
    expect(m).toContain('Cubierta: Calacatta Soft (cuarzo)');
    expect(m).toContain('Tiradores: Barra tubular en Negro mate');
    expect(m).toContain(`$540.000 – $660.000\n(${AVISO_PRECIO})`);
    const fintop = mensajeWhatsApp({ ...consultaCloset, mueble: 'cocina', opciones: { ...opcionesCocina, cubierta: { linea: 'fintop-plus-38', diseno: 'hickory-frida' } } });
    expect(fintop).toContain('Cubierta: Hickory Frida (Fintop+ 38 mm postformado)');
  });

  it('con el tirador oculto el mensaje dice "Tirador oculto"', () => {
    const m = mensajeWhatsApp({ ...consultaCloset, opciones: { ...consultaCloset.opciones, tirador: { modelo: 'tirador-oculto', acabado: 'cobre' } } });
    expect(m).toContain('Tiradores: Tirador oculto');
  });

  it('solo nombra los espacios que caben en el muro', () => {
    const m = mensajeWhatsApp({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, muroACm: 200 },
    });
    expect(m).toContain('Con espacio para refrigerador\n');
    const ambos = mensajeWhatsApp({ ...consultaCloset, mueble: 'cocina', opciones: opcionesCocina });
    expect(ambos).toContain('Con espacio para refrigerador y cocina');
    const sin = mensajeWhatsApp({
      ...consultaCloset,
      mueble: 'cocina',
      opciones: { ...opcionesCocina, espacios: { refrigerador: false, cocina: false } },
    });
    expect(sin).not.toContain('espacio para');
  });
});

describe('dos o más colores en la consulta', () => {
  const con = (opciones: object) => validarConsulta({ ...consultaCloset, opciones: { ...consultaCloset.opciones, ...opciones } });
  const cocinaCon = (opciones: object) =>
    validarConsulta({ ...consultaCloset, mueble: 'cocina', opciones: { ...opcionesCocina, aereos: true, color: 'gris-grafito', ...opciones } });

  it('el mensaje dice qué color va en cada parte', () => {
    const r = cocinaCon({ colorAereos: 'blanco', colorCuerpo: 'roble-santana' });
    if (!r.ok) throw new Error(r.error);
    const m = mensajeWhatsApp(r.consulta);
    expect(m).toContain('Color: Gris Grafito');
    expect(m).toContain('Color de los aéreos: Blanco');
    expect(m).toContain('Color del cuerpo: Roble Santana');
  });

  it('un color repetido, o de aéreos que no lleva, no viaja', () => {
    const r = cocinaCon({ aereos: false, colorAereos: 'blanco', colorCuerpo: 'gris-grafito' });
    if (!r.ok) throw new Error(r.error);
    expect(r.consulta.opciones).not.toHaveProperty('colorAereos');
    expect(r.consulta.opciones).not.toHaveProperty('colorCuerpo');
  });

  it('el cuerpo igual a las puertas sí viaja si los aéreos son de otro color', () => {
    const r = cocinaCon({ colorAereos: 'blanco', colorCuerpo: 'gris-grafito' });
    if (!r.ok) throw new Error(r.error);
    expect(r.consulta.opciones).toMatchObject({ colorAereos: 'blanco', colorCuerpo: 'gris-grafito' });
  });

  it('rechaza un color que no existe', () => {
    expect(con({ colorCuerpo: '=IMPORTXML("x")' }).ok).toBe(false);
    expect(con({ colorCuerpo: 7 }).ok).toBe(false);
  });
});
