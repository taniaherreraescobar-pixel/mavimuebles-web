import {
  FloatType,
  HalfFloatType,
  Mesh,
  NoBlending,
  NormalBlending,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

const VERTICE = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Secuencia de Halton: reparte las muestras parejo, sin amontonarlas. */
export function halton(i: number, base: number): number {
  let f = 1;
  let r = 0;
  for (let n = i + 1; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
}

/**
 * Cuando la vista queda quieta, junta muchas tomas de la misma vista, cada una con la luz desde un punto distinto
 * del ventanal o de la pieza. El promedio da sombras suaves, rincones más oscuros y bordes lisos,
 * como un render, sin cargar el celular mientras se gira.
 */
export class Refinado {
  private toma: WebGLRenderTarget;
  private base: WebGLRenderTarget;
  private suma: WebGLRenderTarget;
  private camara = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private escena = new Scene();
  private sumar: ShaderMaterial;
  private salir: ShaderMaterial;
  private plano: Mesh;

  constructor(private renderer: WebGLRenderer) {
    const preciso = renderer.extensions.has('EXT_float_blend') && renderer.extensions.has('EXT_color_buffer_float');
    this.toma = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    this.base = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    this.suma = new WebGLRenderTarget(1, 1, { type: preciso ? FloatType : HalfFloatType, depthBuffer: false });
    this.sumar = new ShaderMaterial({
      uniforms: { tToma: { value: this.toma.texture }, peso: { value: 1 } },
      vertexShader: VERTICE,
      fragmentShader:
        'uniform sampler2D tToma; uniform float peso; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(tToma, vUv).rgb, 12.0), peso); }',
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: NormalBlending,
      toneMapped: false,
    });
    this.salir = new ShaderMaterial({
      uniforms: { tSuma: { value: this.suma.texture }, tBase: { value: this.base.texture }, mezcla: { value: 1 } },
      vertexShader: VERTICE,
      fragmentShader: `uniform sampler2D tSuma; uniform sampler2D tBase; uniform float mezcla; varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(mix(texture2D(tBase, vUv).rgb, texture2D(tSuma, vUv).rgb, mezcla), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    this.plano = new Mesh(new PlaneGeometry(2, 2), this.sumar);
    this.plano.frustumCulled = false;
    this.escena.add(this.plano);
  }

  tamano(w: number, h: number) {
    for (const t of [this.toma, this.base, this.suma]) t.setSize(w, h);
  }

  /** Guarda la vista normal, para pasar de ella al promedio de a poco. */
  guardarBase(escena: Scene, camara: PerspectiveCamera) {
    this.renderer.setRenderTarget(this.base);
    this.renderer.render(escena, camara);
    this.renderer.setRenderTarget(null);
  }

  /** Suma la toma número i (desde 0), con la cámara corrida menos de un píxel para alisar los bordes. */
  agregar(escena: Scene, camara: PerspectiveCamera, i: number) {
    const { width: w, height: h } = this.toma;
    camara.setViewOffset(w, h, halton(i, 2) - 0.5, halton(i, 3) - 0.5, w, h);
    this.renderer.setRenderTarget(this.toma);
    this.renderer.render(escena, camara);
    camara.clearViewOffset();

    this.sumar.uniforms.peso.value = 1 / (i + 1);
    this.plano.material = this.sumar;
    const limpiar = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.setRenderTarget(this.suma);
    this.renderer.render(this.escena, this.camara);
    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = limpiar;
  }

  /** Muestra el promedio en pantalla; `mezcla` va de 0 (vista normal) a 1 (promedio). */
  mostrar(mezcla: number) {
    this.salir.uniforms.mezcla.value = mezcla;
    this.plano.material = this.salir;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.escena, this.camara);
  }

  liberar() {
    for (const t of [this.toma, this.base, this.suma]) t.dispose();
    this.sumar.dispose();
    this.salir.dispose();
    this.plano.geometry.dispose();
  }
}
