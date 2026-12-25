/**
 * Página interna (no se publica) que usa el mismo visor del diseñador para sacar imágenes fijas.
 * La maneja sacar.mjs. Toda imagen que salga de aquí se publica rotulada "Imagen referencial".
 */
import { piezasCloset } from '../../src/lib/configurador/closet';
import { huecosCocina, piezasCocina } from '../../src/lib/configurador/cocina';
import { Escena, type Modelo } from '../../src/components/configurador/escena';
import { ESTADO_INICIAL } from '../../src/components/configurador/estado';
import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import { dibujarMascaras, type Mascara } from '../../src/components/configurador/visor/mascaras';
import { bajarManilla } from '../../src/components/configurador/visor/manillas';

type Pedido = {
  mueble: 'closet' | 'cocina';
  opciones?: Record<string, unknown>;
  modelo?: Partial<Modelo>;
  espacios?: { refrigerador?: boolean; cocina?: boolean };
  vista?: 'inicial' | 'frente' | 'lateral' | 'aerea' | 'manilla';
  abrir?: boolean;
  ancho?: number;
  alto?: number;
  tomas?: number;
  medidas?: boolean;
};

const visor = document.querySelector<HTMLElement>('#visor')!;
let escena: Escena | null = null;

async function render(p: Pedido): Promise<string> {
  const { ancho = 1200, alto = 900, tomas = 48 } = p;
  visor.style.width = `${ancho / 2}px`;
  visor.style.height = `${alto / 2}px`;
  escena ??= new Escena(visor, { nivel: 'alta' });
  let modelo: Modelo;
  if (p.mueble === 'closet') {
    const o = { ...ESTADO_INICIAL.closet, ...p.opciones };
    modelo = { piezas: piezasCloset(o), color: o.color, colorCuerpo: o.colorCuerpo, tirador: o.tirador, muros: 'atras', ...p.modelo };
  } else {
    const o = { ...ESTADO_INICIAL.cocina, ...p.opciones };
    const espacios = { refrigerador: true, cocina: true, ...p.espacios };
    modelo = {
      piezas: piezasCocina(o, espacios),
      huecos: huecosCocina(o, espacios),
      color: o.color,
      colorAereos: o.colorAereos,
      colorCuerpo: o.colorCuerpo,
      cubierta: o.cubierta,
      tirador: o.tirador,
      muros: o.forma === 'L' ? 'L' : 'atras',
      ...p.modelo,
    };
  }
  if (modelo.tirador) await bajarManilla(modelo.tirador.modelo);
  escena.mostrar(modelo);
  escena.verCotas(p.medidas ?? false);
  escena.abrir(p.abrir ?? false);
  await new Promise((r) => setTimeout(r, 150));
  escena.vista(p.vista ?? 'inicial', false);
  return escena.captura(ancho, alto, tomas).toDataURL('image/png');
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

Object.assign(window, { render, mascara });
