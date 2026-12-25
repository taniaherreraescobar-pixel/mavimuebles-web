import { describe, expect, it } from 'vitest';
import { MedidorDeGiro, nivelInicial } from './calidad';

const equipo = { nucleos: 8, memoria: 8, ahorroDatos: false, apple: false };

describe('calidad con que parte el visor 3D', () => {
  it('un equipo normal parte en alta', () => {
    expect(nivelInicial(equipo)).toBe('alta');
  });

  it('4 núcleos o menos, 4 GB o menos, o ahorro de datos: parte en liviana', () => {
    expect(nivelInicial({ ...equipo, nucleos: 4 })).toBe('liviana');
    expect(nivelInicial({ ...equipo, memoria: 4 })).toBe('liviana');
    expect(nivelInicial({ ...equipo, ahorroDatos: true })).toBe('liviana');
  });

  it('un iPhone informa menos núcleos de los que tiene: no se castiga por eso', () => {
    expect(nivelInicial({ nucleos: 4, memoria: undefined, ahorroDatos: false, apple: true })).toBe('alta');
    expect(nivelInicial({ nucleos: 4, memoria: undefined, ahorroDatos: true, apple: true })).toBe('liviana');
  });

  it('si el navegador no informa nada, parte en alta', () => {
    expect(nivelInicial({ nucleos: undefined, memoria: undefined, ahorroDatos: false, apple: false })).toBe('alta');
  });
});

describe('baja a liviana si el giro va a tirones', () => {
  it('a 60 cuadros por segundo se queda como está', () => {
    const m = new MedidorDeGiro();
    let baja = false;
    for (let i = 0; i < 300; i++) baja ||= m.cuadro(1 / 60);
    expect(baja).toBe(false);
  });

  it('a 20 cuadros por segundo avisa, una sola vez', () => {
    const m = new MedidorDeGiro();
    const avisos = Array.from({ length: 200 }, () => m.cuadro(1 / 20)).filter(Boolean);
    expect(avisos).toHaveLength(1);
  });

  it('un tirón suelto no cuenta', () => {
    const m = new MedidorDeGiro();
    let baja = m.cuadro(0.4);
    for (let i = 0; i < 300; i++) baja ||= m.cuadro(1 / 60);
    expect(baja).toBe(false);
  });
});
