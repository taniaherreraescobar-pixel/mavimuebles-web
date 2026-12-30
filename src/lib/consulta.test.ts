import { describe, expect, it } from 'vitest';
import {
  codigoConsulta,
  enlaceMiDiseno,
  mensajeWhatsApp,
  normalizarTelefono,
  origenDesdeUrl,
  validarConsulta,
} from './consulta';
import { MUEBLES } from './disenador/catalogo';
import { type Diseno, nuevoDiseno } from './disenador/diseno';
import { codificar, decodificar } from './disenador/enlace';
import { CUBIERTA_POR_DEFECTO } from './materiales';

const SITIO = 'https://mavimuebles-web.vercel.app';
const enviada = {
  codigo: 'MV-261205-AB12',
  fecha: '2026-12-05T15:00:00.000Z',
  origen: 'instagram',
  nombre: 'Carolina',
  telefono: '+56933889061',
  comuna: 'Puente Alto',
  diseno: codificar(nuevoDiseno('closet')),
};
const leer = (c: unknown) => {
  const r = validarConsulta(c);
  if (!r.ok) throw new Error(r.error);
  return r.consulta;
};
const con = (d: Diseno) => leer({ ...enviada, diseno: codificar(d) });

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
    const c = leer({ ...enviada, telefono: '9 3388 9061' });
    expect(c.telefono).toBe('+56933889061');
    expect(c.diseno).toEqual(nuevoDiseno('closet'));
  });

  it('acepta todos los muebles', () => {
    for (const m of MUEBLES) expect(con(nuevoDiseno(m.clave)).diseno.tipo).toBe(m.clave);
  });

  it('rechaza si falta el nombre, la comuna o un teléfono válido', () => {
    expect(validarConsulta({ ...enviada, nombre: '  ' }).ok).toBe(false);
    expect(validarConsulta({ ...enviada, comuna: '' }).ok).toBe(false);
    expect(validarConsulta({ ...enviada, telefono: '123' }).ok).toBe(false);
  });

  it('explica el error en palabras simples', () => {
    const r = validarConsulta({ ...enviada, telefono: '123' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/celular/);
  });

  it('rechaza cuerpos que no son una consulta', () => {
    for (const c of [null, 'hola', { ...enviada, codigo: 'x' }]) expect(validarConsulta(c).ok).toBe(false);
  });

  it('rechaza un diseño vacío, inventado o con texto suelto', () => {
    const error = 'Faltan las medidas o las terminaciones del mueble.';
    const bueno = enviada.diseno;
    for (const diseno of [
      undefined,
      '',
      7,
      { tipo: 'closet' },
      bueno.replace('closet', 'mesa'),
      bueno.replace('blanco', 'Llama al 9 1111 1111'),
      bueno.replace('blanco', '=IMPORTXML("x")'),
      bueno.replace('barra-tubular', 'inventado'),
      bueno.replace('negro-mate', 'oro'),
      bueno.replace('colgador', 'lavaplatos'),
    ]) {
      expect(diseno).not.toBe(bueno);
      expect(validarConsulta({ ...enviada, diseno }), String(diseno)).toEqual({ ok: false, error });
    }
  });

  it('lleva las medidas a sus límites y bota lo que no conoce', () => {
    const c = leer({ ...enviada, diseno: enviada.diseno.replace('240.60', '9000.1'), nota: 'texto suelto' });
    expect(c.diseno.medidas).toEqual({ alto: 260, fondo: 55 });
    expect(c).not.toHaveProperty('nota');
  });
});

describe('consultas de la versión anterior (una página que quedó abierta)', () => {
  const closet = {
    anchoCm: 200, altoCm: 240, fondoCm: 55, puertas: 'batientes', cajones: 2, color: 'blanco', espesor: 15,
    tirador: { modelo: 'barra-tubular', acabado: 'acero-inoxidable' },
  };
  const cocina = {
    forma: 'lineal', muroACm: 300, muroBCm: 200, aereos: true, color: 'blanco', cubierta: CUBIERTA_POR_DEFECTO,
    tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' }, espacios: { refrigerador: true, cocina: true },
  };
  const antigua = (mueble: string, opciones: object) => ({ ...enviada, diseno: undefined, mueble, opciones, rango: { min: 1, max: 2, ajustes: [] } });

  it('se aceptan y quedan como un diseño', () => {
    expect(leer(antigua('closet', closet)).diseno).toMatchObject({ tipo: 'closet', medidas: { alto: 240, fondo: 55 } });
    expect(leer(antigua('cocina', cocina)).diseno.tipo).toBe('cocina-lineal');
    expect(leer(antigua('cocina', { ...cocina, forma: 'L' })).diseno.tipo).toBe('cocina-l');
  });

  it('un color antiguo se traduce a su reemplazo y el mensaje dice el nombre nuevo', () => {
    const c = leer(antigua('closet', { ...closet, color: 'gris-humo' }));
    expect(c.diseno.materiales.frentes).toBe('aluminio');
    expect(mensajeWhatsApp(c, SITIO)).toContain('Color: Aluminio');
    expect(leer(antigua('cocina', { ...cocina, color: 'cemento', cubierta: 'cuarzo-referencial', tirador: 'sin-tirador' })).diseno.materiales).toMatchObject({
      frentes: 'pacifico',
      cubierta: { linea: 'cuarzo', diseno: 'blanco-absoluto' },
      tirador: { modelo: 'tirador-oculto', acabado: 'negro-mate' },
    });
  });

  it('rechaza opciones vacías o inventadas', () => {
    for (const c of [antigua('closet', {}), antigua('mesa', closet), antigua('closet', { ...closet, color: 'rosado' }), antigua('closet', { ...closet, colorCuerpo: 7 })]) {
      expect(validarConsulta(c).ok).toBe(false);
    }
  });
});

describe('mensajeWhatsApp', () => {
  it('lleva el enlace al diseño, los módulos, las terminaciones y los datos de contacto', () => {
    expect(mensajeWhatsApp(con(nuevoDiseno('mueble-tv')), SITIO)).toBe(
      `Hola, quiero cotizar un mueble de TV a medida.

Mi diseño: ${SITIO}/disena-tu-mueble/#d=${codificar(nuevoDiseno('mueble-tv'))}

Mueble de TV, modelo "Rack de 1,8 m"
Medidas: 180 × 50 × 40 cm (ancho × alto × fondo)

Módulos, de izquierda a derecha:
1. Cajonera de 60 cm, 2 cajones
2. Abierto de 60 cm, 1 repisa
3. Cajonera de 60 cm, 2 cajones

Color: Nogal Amazónico
Color del cuerpo: Gris Grafito
Manillas: Tirador oculto

Nombre: Carolina
Comuna: Puente Alto
Código: MV-261205-AB12`,
    );
  });

  it('nunca lleva un precio', () => {
    for (const m of MUEBLES) expect(mensajeWhatsApp(con(nuevoDiseno(m.clave)), SITIO)).not.toMatch(/\$|precio|rango/i);
  });

  it('el enlace abre el mismo diseño y no lleva datos de la persona', () => {
    const c = con(nuevoDiseno('cocina-l'));
    const enlace = enlaceMiDiseno(c.diseno, SITIO);
    expect(decodificar(new URL(enlace).hash.replace('#d=', ''))).toEqual(c.diseno);
    expect(enlace).not.toMatch(/Carolina|Puente|933889061/);
  });
});
