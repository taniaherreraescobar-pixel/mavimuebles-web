import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { buscarTarjeta, deltaE, tonoPromedio } from './tono.mjs';

const liso = (hex: string, lado = 10) =>
  sharp({ create: { width: lado, height: lado, channels: 3, background: hex } }).png().toBuffer();

describe('tonoPromedio', () => {
  it('devuelve el color de una imagen lisa', async () => {
    expect(await tonoPromedio(await liso('#336699'))).toBe('#336699');
  });

  it('ignora el borde: cuenta solo el 60 % central', async () => {
    const azul = await sharp({ create: { width: 60, height: 60, channels: 3, background: '#0000ff' } }).png().toBuffer();
    const imagen = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#ff0000' } })
      .composite([{ input: azul, left: 20, top: 20 }])
      .png()
      .toBuffer();
    expect(await tonoPromedio(imagen)).toBe('#0000ff');
  });

  it('puede medir otra proporción del centro (Fintop: el 50 %)', async () => {
    const azul = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#0000ff' } }).png().toBuffer();
    const imagen = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#ff0000' } })
      .composite([{ input: azul, left: 25, top: 25 }])
      .png()
      .toBuffer();
    expect(await tonoPromedio(imagen, 0.5)).toBe('#0000ff');
  });
});

describe('deltaE', () => {
  it('es 0 para el mismo color y grande entre blanco y negro', () => {
    expect(deltaE('#ffffff', '#ffffff')).toBe(0);
    expect(deltaE('#000000', '#ffffff')).toBeGreaterThan(90);
  });
});

describe('buscarTarjeta', () => {
  const t = (titulo: string, categoria: string) => ({ titulo, categoria, imagen: `${titulo}.webp` });
  const tarjetas = [
    t('Nogal Amazónico Basic', 'maderas'),
    t('Coigüe Chocolate Basic', 'maderas'),
    t('Coigüe Basic', 'maderas'),
    t('Blanco Alto Brillo', 'alto-brillo'),
    t('Gris Grafito Ultra Mate ', 'ultra-mate'),
    t('Blanco Softwood', 'unicolor'),
    t('Gris Grafito Softwood', 'unicolor'),
    t('Boreal Basic', 'unicolor'),
    t('Lino Softwood', 'piedras-textiles'),
    t('Lino Nórdico', 'piedras-textiles'),
    t('Fresno Humo  Naturale', 'maderas'),
  ];

  it('elige la primera tarjeta del nombre, en el orden de la página', () => {
    expect(buscarTarjeta('Lino', tarjetas)?.titulo).toBe('Lino Softwood');
  });

  it('entiende los nombres que Masisa escribe distinto', () => {
    expect(buscarTarjeta('Verde Boreal', tarjetas)?.titulo).toBe('Boreal Basic');
    expect(buscarTarjeta('Coihue Chocolate', tarjetas)?.titulo).toBe('Coigüe Chocolate Basic');
    expect(buscarTarjeta('Coihue', tarjetas)?.titulo).toBe('Coigüe Basic');
    expect(buscarTarjeta('Fresno Humo', tarjetas)?.titulo).toBe('Fresno Humo  Naturale');
  });

  it('nunca elige ultra mate ni alto brillo', () => {
    expect(buscarTarjeta('Blanco', tarjetas)?.titulo).toBe('Blanco Softwood');
    expect(buscarTarjeta('Gris Grafito', tarjetas)?.titulo).toBe('Gris Grafito Softwood');
  });

  it('prefiere el nombre exacto, sin la textura, antes que uno que solo empieza igual', () => {
    // En la página "Coigüe Chocolate" va antes que "Coigüe".
    expect(buscarTarjeta('Coihue', tarjetas)?.titulo).toBe('Coigüe Basic');
    expect(buscarTarjeta('Cedro', [t('Cedro Poro Natural', 'maderas')])?.titulo).toBe('Cedro Poro Natural');
  });

  it('si no hay nombre exacto, acepta uno que empieza igual', () => {
    expect(buscarTarjeta('Concreto', [t('Concreto Metropolitan Naturale', 'piedras-textiles')])?.titulo).toBe(
      'Concreto Metropolitan Naturale',
    );
  });

  it('devuelve null si el nombre no está', () => {
    expect(buscarTarjeta('Fogón', tarjetas)).toBeNull();
    expect(buscarTarjeta('Roble Milano', tarjetas)).toBeNull();
  });
});
