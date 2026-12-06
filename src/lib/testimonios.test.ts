import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TESTIMONIOS, altFotoTestimonio, firma, type Testimonio } from './testimonios';

const t = (p: Partial<Testimonio>): Testimonio => ({ texto: 'Quedó perfecto', ...p });

describe('firma', () => {
  it('con nombre y comuna muestra los dos', () => {
    expect(firma(t({ nombre: 'Carolina Pérez', comuna: 'Puente Alto', canal: 'whatsapp' }))).toBe(
      'Carolina Pérez, Puente Alto',
    );
  });
  it('con nombre y sin comuna muestra solo el nombre', () => {
    expect(firma(t({ nombre: 'Carolina Pérez' }))).toBe('Carolina Pérez');
  });
  it('sin nombre dice por dónde llegó la opinión', () => {
    expect(firma(t({ canal: 'whatsapp' }))).toBe('Cliente por WhatsApp');
    expect(firma(t({ canal: 'instagram' }))).toBe('Cliente por Instagram');
    expect(firma(t({ canal: 'comentario-instagram' }))).toBe('Comentario en Instagram');
  });
  it('sin nombre ni canal', () => {
    expect(firma(t({}))).toBe('Cliente de MaviMuebles');
  });
  it('con usuario de Instagram lo muestra tal como sale', () => {
    expect(firma(t({ usuario: 'naroha_carolina', canal: 'comentario-instagram' }))).toBe(
      '@naroha_carolina en Instagram',
    );
  });
  it('si hay nombre y apellido, manda el nombre', () => {
    expect(firma(t({ nombre: 'Carolina Pérez', usuario: 'naroha_carolina', canal: 'instagram' }))).toBe(
      'Carolina Pérez',
    );
  });
});

describe('altFotoTestimonio', () => {
  it('usa el nombre y la comuna si los hay', () => {
    expect(altFotoTestimonio(t({ nombre: 'Carolina Pérez', comuna: 'Puente Alto' }))).toBe(
      'Trabajo de Carolina Pérez en Puente Alto',
    );
    expect(altFotoTestimonio(t({ nombre: 'Carolina Pérez' }))).toBe('Trabajo de Carolina Pérez');
  });
  it('sin nombre no inventa uno', () => {
    expect(altFotoTestimonio(t({ canal: 'whatsapp' }))).toBe('Trabajo de un cliente de MaviMuebles');
  });
});

describe('testimonios.json', () => {
  it('cada opinión tiene texto', () => {
    for (const x of TESTIMONIOS) expect(x.texto.trim().length).toBeGreaterThan(0);
  });

  it('si lleva nombre, es nombre y apellido (regla de Tania)', () => {
    for (const x of TESTIMONIOS) {
      if (x.nombre) expect(x.nombre.trim().split(/\s+/).length, x.nombre).toBeGreaterThanOrEqual(2);
    }
  });

  it('no publica usuarios de redes como nombre', () => {
    for (const x of TESTIMONIOS) if (x.nombre) expect(x.nombre, x.nombre).not.toMatch(/[@_]/);
  });

  it('el usuario de Instagram va sin @ ni espacios', () => {
    for (const x of TESTIMONIOS) if (x.usuario) expect(x.usuario, x.usuario).toMatch(/^[a-z0-9._]+$/i);
  });

  it('cada foto existe', () => {
    for (const x of TESTIMONIOS) {
      if (x.foto) expect(existsSync(join(process.cwd(), 'src/assets/testimonios', x.foto)), x.foto).toBe(true);
    }
  });
});
