import { describe, expect, it } from 'vitest';
import { type Destinos, evento, guardarOrigen } from './eventos';

function registro() {
  const llamadas: unknown[][] = [];
  const destinos: Destinos = {
    vercel: (...a) => void llamadas.push(['vercel', ...a]),
    meta: (...a) => void llamadas.push(['meta', ...a]),
  };
  return { llamadas, destinos };
}

describe('evento', () => {
  it('envía el evento a Vercel con sus datos', () => {
    const { llamadas, destinos } = registro();
    evento('configurador_usado', { mueble: 'cocina' }, destinos);
    expect(llamadas).toContainEqual(['vercel', 'configurador_usado', { mueble: 'cocina' }]);
  });

  it('con el píxel de Meta, manda el evento propio y el estándar que sirve para la publicidad', () => {
    const { llamadas, destinos } = registro();
    evento('clic_whatsapp', { origen: 'flotante' }, destinos);
    evento('consulta_enviada', { mueble: 'closet' }, destinos);
    evento('configurador_usado', {}, destinos);
    expect(llamadas.filter((l) => l[0] === 'meta')).toEqual([
      ['meta', 'trackCustom', 'clic_whatsapp', { origen: 'flotante' }],
      ['meta', 'track', 'Contact', { origen: 'flotante' }],
      ['meta', 'trackCustom', 'consulta_enviada', { mueble: 'closet' }],
      ['meta', 'track', 'Lead', { mueble: 'closet' }],
      ['meta', 'trackCustom', 'configurador_usado', {}],
    ]);
  });

  it('sin píxel ni Vercel no falla', () => {
    expect(() => evento('clic_whatsapp', {}, {})).not.toThrow();
  });

  it('si un medidor falla, igual avisa al otro y no rompe la página', () => {
    const llamadas: string[] = [];
    const destinos: Destinos = {
      vercel: () => {
        throw new Error('bloqueado');
      },
      meta: (...a) => void llamadas.push(String(a[1])),
    };
    expect(() => evento('consulta_enviada', {}, destinos)).not.toThrow();
    expect(llamadas).toEqual(['consulta_enviada', 'Lead']);
  });
});

function almacen(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k: string) => datos[k] ?? null,
    setItem: (k: string, v: string) => void (datos[k] = v),
  };
}

describe('guardarOrigen', () => {
  it('guarda el utm_source de la página de llegada', () => {
    const a = almacen();
    guardarOrigen(new URL('https://mavimuebles.vercel.app/?utm_source=Instagram'), a);
    expect(a.datos['mv-origen']).toBe('instagram');
  });

  it('una visita sin utm queda como directo', () => {
    const a = almacen();
    guardarOrigen(new URL('https://mavimuebles.vercel.app/cocinas/'), a);
    expect(a.datos['mv-origen']).toBe('directo');
  });

  it('al seguir navegando no se pierde el origen de la llegada', () => {
    const a = almacen({ 'mv-origen': 'instagram' });
    guardarOrigen(new URL('https://mavimuebles.vercel.app/disena-tu-mueble/'), a);
    expect(a.datos['mv-origen']).toBe('instagram');
  });

  it('un utm nuevo en la misma visita reemplaza a directo', () => {
    const a = almacen({ 'mv-origen': 'directo' });
    guardarOrigen(new URL('https://mavimuebles.vercel.app/?utm_source=marketplace'), a);
    expect(a.datos['mv-origen']).toBe('marketplace');
  });

  it('si el navegador bloquea el almacenamiento, no falla', () => {
    const bloqueado = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(() => guardarOrigen(new URL('https://mavimuebles.vercel.app/?utm_source=instagram'), bloqueado)).not.toThrow();
  });
});
