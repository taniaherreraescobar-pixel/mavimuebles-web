import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL } from './estado';
import { resumenDiseno } from './imagen';

describe('texto de la imagen que se guarda', () => {
  it('un clóset lleva medidas, colores y manilla', () => {
    const e = { ...ESTADO_INICIAL, closet: { ...ESTADO_INICIAL.closet, color: 'roble-santana', colorCuerpo: 'blanco' } };
    expect(resumenDiseno(e)).toEqual([
      'Clóset de 200 × 240 × 60 cm',
      'Roble Santana, cuerpo Blanco',
      'Barra tubular en Acero inoxidable',
    ]);
  });

  it('una cocina en L lleva sus dos muros y la cubierta', () => {
    const e = { ...ESTADO_INICIAL, mueble: 'cocina' as const, cocina: { ...ESTADO_INICIAL.cocina, forma: 'L' as const } };
    expect(resumenDiseno(e)[0]).toBe('Cocina en L de 300 + 200 cm');
    expect(resumenDiseno(e)[2]).toContain('Cubierta');
  });

  it('nunca lleva precio: el precio va siempre con su aviso', () => {
    expect(resumenDiseno(ESTADO_INICIAL).join(' ')).not.toContain('$');
  });
});
