import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Nivel } from './calidad';

/**
 * Dibujos de veta, piedra y piso, hechos por la tarjeta gráfica al abrir el visor: no se descarga nada
 * y son propios (no salen de las cartas de Masisa ni de Finsa). Cada imagen guarda en sus canales
 * dónde va la veta (rojo), el poro o el punto claro (verde) y la variación suave del tono (azul); el color lo pone cada
 * material, así que las 49 melaminas usan las mismas imágenes. Todas se repiten sin que se note el corte.
 */
export type Mascara = 'madera' | 'grano' | 'marmol' | 'piso';

/** Metros que cubre cada imagen, a lo ancho y a lo largo de la veta. */
const MEDIDAS: Record<Mascara, [number, number]> = {
  madera: [0.9, 1.8],
  grano: [0.6, 0.6],
  marmol: [1.6, 1.6],
  piso: [1.52, 2.6],
};

const COMUN = /* glsl */ `
precision highp float;
varying vec2 vUv;
float azar(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/* Ruido suave que se repite cada 'per' celdas. */
float ruido(vec2 p, vec2 per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, per);
  vec2 b = mod(i + 1.0, per);
  return mix(mix(azar(a), azar(vec2(b.x, a.y)), f.x), mix(azar(vec2(a.x, b.y)), azar(b), f.x), f.y);
}
float nubes(vec2 uv, vec2 per) {
  float s = 0.0;
  float k = 0.5;
  for (int i = 0; i < 4; i++) {
    s += k * ruido(uv * per, per);
    per *= 2.0;
    k *= 0.5;
  }
  return s / 0.9375;
}`;

const DIBUJOS: Record<Mascara, string> = {
  madera: /* glsl */ `
void main() {
  vec2 p = vUv;
  p.x += (ruido(vUv * vec2(3.0, 2.0), vec2(3.0, 2.0)) - 0.5) * 0.03;
  /* Las curvas de nivel de un ruido muy estirado dibujan los arcos ("catedrales") de una tabla. */
  float ancho = ruido(p * vec2(4.0, 1.0), vec2(4.0, 1.0)) + 0.3 * ruido(p * vec2(11.0, 1.0), vec2(11.0, 1.0));
  float relieve = ancho * 12.0 + ruido(p * vec2(70.0, 3.0), vec2(70.0, 3.0)) * 0.5;
  float anillo = fract(relieve);
  float veta = smoothstep(0.1, 0.82, anillo) * (1.0 - smoothstep(0.9, 1.0, anillo));
  float hebra = ruido(p * vec2(190.0, 5.0), vec2(190.0, 5.0)) * 0.6 + ruido(p * vec2(420.0, 9.0), vec2(420.0, 9.0)) * 0.4;
  float poro = smoothstep(0.72, 0.95, ruido(p * vec2(500.0, 46.0), vec2(500.0, 46.0))) * (0.35 + 0.65 * veta);
  float tono = nubes(vUv + 0.37, vec2(6.0, 1.0));
  gl_FragColor = vec4(clamp(veta * 0.3 + hebra * 0.55 + poro * 0.3, 0.0, 1.0), poro, tono, 1.0);
}`,
  grano: /* glsl */ `
void main() {
  float a = ruido(vUv * 330.0, vec2(330.0));
  float b = ruido(vUv * 210.0 + 7.0, vec2(210.0));
  float c = ruido(vUv * 120.0 + 3.0, vec2(120.0));
  float oscuro = smoothstep(0.66, 0.88, a) * 0.7 + smoothstep(0.74, 0.92, c) * 0.6;
  float claro = smoothstep(0.7, 0.92, b);
  gl_FragColor = vec4(clamp(oscuro, 0.0, 1.0), claro, nubes(vUv, vec2(4.0)), 1.0);
}`,
  marmol: /* glsl */ `
float veta(vec2 uv, vec2 per, float finura) {
  vec2 q = uv + vec2(nubes(uv + 0.13, vec2(3.0)), nubes(uv + 0.71, vec2(3.0))) * 0.22;
  float n = nubes(q, per);
  return pow(1.0 - min(1.0, abs(n - 0.5) * 5.0), finura);
}
void main() {
  float zonas = smoothstep(0.35, 0.7, nubes(vUv + 0.5, vec2(2.0)));
  float gruesa = veta(vUv, vec2(2.0, 3.0), 9.0) * (0.35 + 0.65 * zonas);
  float fina = veta(vUv + 0.31, vec2(4.0, 5.0), 22.0) * 0.55 * zonas;
  float halo = veta(vUv, vec2(2.0, 3.0), 2.2) * 0.22;
  gl_FragColor = vec4(clamp(gruesa + fina + halo, 0.0, 1.0), 0.0, nubes(vUv, vec2(3.0)), 1.0);
}`,
  piso: /* glsl */ `
void main() {
  /* 8 corridas de tablas de 19 cm; cada una con 2 tablas de 130 cm, corridas entre sí. */
  float fila = floor(vUv.x * 8.0);
  float largo = vUv.y * 2.0 + azar(vec2(fila, 4.0));
  float tabla = mod(floor(largo), 2.0) + fila * 2.0;
  vec2 d = vec2(fract(vUv.x * 8.0), fract(largo));
  float borde = min(min(d.x, 1.0 - d.x) * 0.19, min(d.y, 1.0 - d.y) * 1.3);
  float junta = 1.0 - smoothstep(0.0008, 0.0024, borde);
  vec2 p = vec2(d.x + tabla * 3.0, d.y + tabla);
  float relieve = nubes(p * vec2(0.125, 0.5) + azar(vec2(tabla, 1.0)), vec2(16.0, 1.0)) * 7.0;
  float anillo = fract(relieve);
  float veta = smoothstep(0.1, 0.8, anillo) * (1.0 - smoothstep(0.88, 1.0, anillo));
  float hebra = ruido(vUv * vec2(420.0, 9.0), vec2(420.0, 9.0));
  gl_FragColor = vec4(clamp(veta * 0.4 + hebra * 0.45, 0.0, 1.0), junta, azar(vec2(tabla, 9.0)), 1.0);
}`,
};

export function dibujarMascaras(renderer: WebGLRenderer, nivel: Nivel): Record<Mascara, Texture> {
  const camara = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  const escena = new Scene();
  const plano = new Mesh(new PlaneGeometry(1, 1));
  plano.frustumCulled = false;
  escena.add(plano);
  const anterior = renderer.getRenderTarget();
  const salida = {} as Record<Mascara, Texture>;
  const lado = nivel === 'alta' ? 1024 : 512;

  for (const clave of Object.keys(DIBUJOS) as Mascara[]) {
    const [ancho, largo] = MEDIDAS[clave];
    const destino = new WebGLRenderTarget(lado, largo > ancho * 1.5 ? lado * 2 : lado, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      colorSpace: NoColorSpace,
      anisotropy: nivel === 'alta' ? 8 : 2,
    });
    const material = new ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: COMUN + DIBUJOS[clave],
      depthTest: false,
      toneMapped: false,
    });
    plano.material = material as never;
    renderer.setRenderTarget(destino);
    renderer.render(escena, camara);
    material.dispose();
    destino.texture.repeat = new Vector2(1 / ancho, 1 / largo);
    salida[clave] = destino.texture;
  }
  renderer.setRenderTarget(anterior);
  plano.geometry.dispose();
  return salida;
}
