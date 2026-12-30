/**
 * Página interna (no se publica) que usa el mismo visor del diseñador para sacar imágenes fijas.
 * La maneja sacar.mjs. Toda imagen que salga de aquí se publica rotulada "Imagen referencial".
 */
import { Escena, type Lugar, type Vista } from '../../src/components/disenador/escena';
import type { Arriba, IdFila, Materiales, TipoModulo, TipoMueble } from '../../src/lib/disenador/catalogo';
import { type Diseno, nuevoDiseno, sanear } from '../../src/lib/disenador/diseno';
import { decodificar, desdeParametros } from '../../src/lib/disenador/enlace';
import { MODULOS, MUEBLES } from '../../src/lib/disenador/catalogo';
import { COMBINACIONES, enlaceDiseno } from '../../src/lib/combinaciones';
import { MODELOS_TIRADOR } from '../../src/lib/materiales';
import { GRUPO } from '../../src/components/disenador/miniaturas';
import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import { dibujarMascaras, type Mascara } from '../../src/components/disenador/visor/mascaras';
import { bajarManilla } from '../../src/components/disenador/visor/manillas';

type Pedido = {
  /** Un modelo listo, los parámetros de un enlace de la web (?mueble=…) o un diseño del enlace "Mi diseño". */
  tipo?: TipoMueble;
  modelo?: string;
  parametros?: string;
  diseno?: string;
  /** Cambios sobre ese diseño: materiales sueltos, o una fila con otros módulos. */
  materiales?: Partial<Materiales>;
  filas?: Partial<Record<IdFila, { tipo: TipoModulo; ancho: number; cantidad?: number; repisas?: number; arriba?: Arriba }[]>>;
  opciones?: Diseno['opciones'];
  ventanas?: Diseno['ventanas'];
  /** Mostrar solo la fila, sin límites de largo: para las miniaturas de un módulo. */
  suelto?: boolean;
  vista?: Vista;
  abrir?: boolean;
  elegido?: Lugar;
  ancho?: number;
  alto?: number;
  tomas?: number;
  medidas?: boolean;
  /** Con la decoración del render final. */
  decorado?: boolean;
};

const visor = document.querySelector<HTMLElement>('#visor')!;
let escena: Escena | null = null;

function disenoDe(p: Pedido): Diseno {
  const base = p.diseno ? decodificar(p.diseno) : p.parametros ? desdeParametros(new URLSearchParams(p.parametros)) : nuevoDiseno(p.tipo!, p.modelo);
  if (!base) throw new Error('el pedido no es un diseño');
  const d = { ...base, opciones: { ...base.opciones, ...p.opciones }, materiales: { ...base.materiales, ...p.materiales }, filas: { ...base.filas, ...p.filas }, ...(p.ventanas ? { ventanas: p.ventanas } : {}) } as Diseno;
  if (p.suelto) return d;
  const limpio = sanear(d);
  if (!limpio) throw new Error('el pedido trae algo que no existe');
  return limpio;
}

async function render(p: Pedido): Promise<string> {
  const { ancho = 1200, alto = 900, tomas = 48 } = p;
  visor.style.width = `${ancho / 2}px`;
  visor.style.height = `${alto / 2}px`;
  escena ??= new Escena(visor, { nivel: 'alta' });
  const d = disenoDe(p);
  await bajarManilla(d.materiales.tirador.modelo);
  escena.mostrar(d);
  escena.verCotas(p.medidas ?? false);
  escena.elegir(p.elegido ?? null);
  escena.abrir(p.abrir ?? false);
  await new Promise((r) => setTimeout(r, 150));
  escena.vista(p.vista ?? 'inicial', false);
  return escena.captura(ancho, alto, tomas, p.elegido !== undefined, p.decorado).toDataURL('image/png');
}

/** El dibujo de veta o de mármol como imagen, para las muestras de color de la página. */
function mascara(clave: Mascara, lado = 360): string {
  const renderer = new WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(lado, lado, false);
  const textura = dibujarMascaras(renderer, 'alta')[clave];
  const plano = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { t: { value: textura } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(t, vUv * vec2(${clave === 'madera' ? '0.36, 0.18' : '0.7, 0.7'})).rgb, 1.0); }`,
    }),
  );
  plano.frustumCulled = false;
  renderer.setRenderTarget(null);
  renderer.render(new Scene().add(plano), new Camera());
  return renderer.domElement.toDataURL('image/png');
}

/** Todas las imágenes que usa la web: modelos, módulos, manillas, combinaciones de la portada y texturas de las muestras. */
function pedidos(): Record<string, Pedido | { mascara: Mascara }> {
  const p: Record<string, Pedido | { mascara: Mascara }> = {};
  const modulo = { suelto: true, ancho: 400, alto: 300, tomas: 32 };
  for (const m of MUEBLES) {
    for (const x of m.modelos) p[`modelo-${x.clave}`] = { tipo: m.clave, modelo: x.clave, ancho: 720, alto: 540, tomas: 40 };
    // Los módulos de ropa se dibujan sin puertas, como en el walk-in, para que se vea qué traen.
    const tipo = GRUPO[m.clave] === 'ropa' ? 'walk-in' : GRUPO[m.clave] === 'cocina' ? 'cocina-lineal' : m.clave;
    for (const f of m.filas) {
      for (const t of f.modulos) {
        if (t === 'libre') continue;
        const { normal: ancho, cantidad, repisas } = MODULOS[t];
        p[`modulo-${GRUPO[m.clave]}-${t}`] ??= { ...modulo, tipo, filas: { a: [{ tipo: t, ancho, cantidad: cantidad?.normal, repisas: repisas?.normal }] }, vista: ['lavaplatos', 'encimera'].includes(t) ? 'aerea' : 'inicial' };
      }
      for (const arriba of f.arriba) {
        const abajo = arriba === 'campana' ? 'cocina' : f.modulos.includes('base') ? 'base' : 'cajonera';
        p[`arriba-${GRUPO[m.clave]}-${arriba}`] ??= { ...modulo, tipo, filas: { a: [{ tipo: abajo, ancho: 60, arriba }] } };
      }
    }
  }
  for (const { clave } of MODELOS_TIRADOR) {
    p[`manilla-${clave}`] = {
      tipo: 'cocina-lineal',
      filas: { a: [{ tipo: 'base', ancho: 80 }, { tipo: 'base', ancho: 80 }, { tipo: 'base', ancho: 80 }] },
      materiales: { frentes: 'blanco', aereos: undefined, tirador: { modelo: clave, acabado: 'negro-mate' } },
      vista: 'manilla', ancho: 320, alto: 240, tomas: 48,
    };
  }
  for (const c of COMBINACIONES) {
    p[`combinacion-${c.clave}`] = { parametros: enlaceDiseno(c).split('?')[1], abrir: c.abierto, ancho: 1600, alto: 1200, tomas: 40 };
  }
  return { ...p, 'mascara-madera': { mascara: 'madera' }, 'mascara-marmol': { mascara: 'marmol' } };
}

Object.assign(window, { render, mascara, pedidos });
