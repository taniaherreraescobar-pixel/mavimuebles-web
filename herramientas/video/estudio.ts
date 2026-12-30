/**
 * El estudio donde se filma el video: dibuja un cuadro promediando varias tomas, cada una con la luz, la cámara y el
 * reloj corridos un poco. De ahí salen las sombras suaves, los rincones oscuros, los bordes lisos y el barrido del movimiento.
 */
import {
  Color,
  DirectionalLight,
  FloatType,
  HalfFloatType,
  HemisphereLight,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoBlending,
  ConstantAlphaFactor,
  CustomBlending,
  OneMinusConstantAlphaFactor,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { prepararMateriales } from '../../src/components/disenador/materiales';
import { crearAmbiente } from '../../src/components/disenador/visor/ambiente';
import { dibujarMascaras } from '../../src/components/disenador/visor/mascaras';
import { halton } from '../../src/components/disenador/visor/refinado';
import { SOL } from './utileria';

const VERTICE = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export type Toma = {
  pos: Vector3;
  mira: Vector3;
  fov: number;
  /** Radio del lente en metros (0: todo enfocado) y distancia a la que enfoca. */
  lente?: number;
  /** Inclinación de la cámara, en radianes. */
  giro?: number;
};

export class Estudio {
  readonly renderer: WebGLRenderer;
  readonly escena = new Scene();
  readonly camara = new PerspectiveCamera(30, 1, 0.05, 60);
  readonly sol = new DirectionalLight('#ffe9cc', 1);
  readonly ventana = new DirectionalLight('#fff8ef', 1);
  readonly cielo = new DirectionalLight('#eef3ff', 1);
  readonly relleno = new HemisphereLight('#ffffff', '#e2d3bf', 0.5);
  readonly ambiente: Texture;
  /** Hacia dónde apuntan las luces. */
  readonly foco = new Vector3(0, 1.2, 0);
  /** Luz del día: 1 normal; más bajo, atardecer (para que se luzcan los LED). */
  dia = 1;
  alcance = 3.4;

  private toma: WebGLRenderTarget;
  private suma: WebGLRenderTarget;
  private halos: WebGLRenderTarget[] = [];
  private plano = new Mesh(new PlaneGeometry(2, 2));
  private lienzo = new Scene();
  private plana = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sumar: ShaderMaterial;
  private borroso: ShaderMaterial;
  private salir: ShaderMaterial;

  constructor(
    readonly ancho: number,
    readonly alto: number,
  ) {
    this.renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(ancho, alto, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.localClippingEnabled = true;
    this.ambiente = crearAmbiente(this.renderer);
    prepararMateriales({ mascaras: dibujarMascaras(this.renderer, 'alta'), ambiente: this.ambiente, nivel: 'alta' });
    this.escena.background = new Color('#d9d4cb');
    this.escena.environment = this.ambiente;
    this.escena.environmentIntensity = 0.24;

    for (const [luz, lado] of [
      [this.sol, 2048],
      [this.ventana, 1024],
      [this.cielo, 1024],
    ] as const) {
      luz.castShadow = true;
      luz.shadow.mapSize.set(lado, lado);
      luz.shadow.bias = -0.0005;
      luz.shadow.normalBias = 0.012;
      luz.shadow.radius = luz === this.sol ? 2 : 4;
      this.escena.add(luz, luz.target);
    }
    this.escena.add(this.relleno);
    this.camara.aspect = ancho / alto;

    this.toma = new WebGLRenderTarget(ancho, alto, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace });
    this.suma = new WebGLRenderTarget(ancho, alto, { type: FloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    for (const k of [4, 4, 16, 16]) {
      this.halos.push(new WebGLRenderTarget(Math.round(ancho / k), Math.round(alto / k), { type: HalfFloatType, depthBuffer: false }));
    }
    this.sumar = new ShaderMaterial({
      uniforms: { t: { value: this.toma.texture } },
      vertexShader: VERTICE,
      fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = min(texture2D(t, vUv), 16.0); }',
      depthTest: false,
      depthWrite: false,
      transparent: true,
      // El peso de cada toma va aparte (blendAlpha): así el alfa guarda qué parte del punto tiene mueble.
      blending: CustomBlending,
      blendSrc: ConstantAlphaFactor,
      blendDst: OneMinusConstantAlphaFactor,
      toneMapped: false,
    });
    this.borroso = new ShaderMaterial({
      uniforms: { t: { value: null }, paso: { value: new Vector2() }, umbral: { value: 0 } },
      vertexShader: VERTICE,
      fragmentShader: `uniform sampler2D t; uniform vec2 paso; uniform float umbral; varying vec2 vUv;
        void main() {
          vec3 s = vec3(0.0); float w = 0.0;
          for (int i = -6; i <= 6; i++) {
            float k = exp(-float(i * i) / 14.0);
            vec3 c = texture2D(t, vUv + paso * float(i)).rgb;
            if (umbral > 0.0) c *= smoothstep(umbral, umbral * 1.6, max(c.r, max(c.g, c.b)));
            s += c * k; w += k;
          }
          gl_FragColor = vec4(s / w, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
    });
    this.salir = new ShaderMaterial({
      uniforms: {
        t: { value: this.suma.texture },
        h1: { value: this.halos[1].texture },
        h2: { value: this.halos[3].texture },
        halo: { value: 0.35 },
        exposicion: { value: 1 },
        recorte: { value: 0 },
        vineta: { value: 0.2 },
        aspecto: { value: ancho / alto },
        semilla: { value: 0 },
      },
      vertexShader: VERTICE,
      // Curva de película suave: conserva el tono de la melamina en los medios y comprime los brillos.
      fragmentShader: `uniform sampler2D t; uniform sampler2D h1; uniform sampler2D h2; uniform float halo; uniform float exposicion; uniform float recorte; uniform float vineta; uniform float aspecto; uniform float semilla; varying vec2 vUv;
        float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          vec4 s = texture2D(t, vUv);
          vec3 c = s.rgb + halo * (0.6 * texture2D(h1, vUv).rgb + texture2D(h2, vUv).rgb);
          if (recorte > 0.5) c /= max(s.a, 0.002);
          vec2 d = (vUv - 0.5) * vec2(min(1.0, aspecto * 1.3), min(1.0, 1.3 / aspecto));
          c *= exposicion * (1.0 - vineta * smoothstep(0.18, 0.95, length(d) * 1.35));
          float pico = max(c.r, max(c.g, c.b));
          if (pico > 0.76) {
            float nuevo = 1.0 - 0.0576 / (pico - 0.52);
            c *= nuevo / pico;
            float g = 1.0 - 1.0 / (0.15 * (pico - nuevo) + 1.0);
            c = mix(c, vec3(nuevo), g);
          }
          c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          /* Un poco de contraste en la imagen final. */
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
          c += (azar(gl_FragCoord.xy + semilla) - 0.5) * 0.011;
          if (recorte > 0.5) c = mix(vec3(1.0), min(c, vec3(1.0)), s.a);
          gl_FragColor = vec4(c, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
    });
    this.plano.frustumCulled = false;
    this.lienzo.add(this.plano);
  }

  /** Deja los muebles solos sobre blanco puro, sin cambiarles el tono. */
  sobreBlanco() {
    this.escena.background = null;
    this.renderer.setClearColor(0x000000, 0);
    this.salir.uniforms.recorte.value = 1;
  }

  private pintar(material: ShaderMaterial, destino: WebGLRenderTarget | null) {
    this.plano.material = material as never;
    this.renderer.setRenderTarget(destino);
    this.renderer.render(this.lienzo, this.plana);
  }

  private luces(i: number, n: number) {
    const [a, b, c] = [halton(i, 2), halton(i, 3), halton(i, 5)];
    const poner = (luz: DirectionalLight, d: Vector3, alcance: number, lejos = 11) => {
      const s = luz.shadow.camera;
      s.left = s.bottom = -alcance;
      s.right = s.top = alcance;
      s.near = 0.1;
      s.far = lejos + 9;
      s.updateProjectionMatrix();
      luz.target.position.copy(this.foco);
      luz.position.copy(d).normalize().multiplyScalar(lejos).add(this.foco);
      luz.target.updateMatrixWorld();
    };
    const dia = this.dia;
    this.sol.intensity = 1.55 * dia;
    this.ventana.intensity = 0.95 * dia;
    this.cielo.intensity = 1.35 * dia;
    this.relleno.intensity = 0.5 * dia;
    this.escena.environmentIntensity = 0.24 * (0.35 + 0.65 * dia);
    // La ventana está a 13 m, detrás de las otras dos luces: solo le hace sombra al sol.
    poner(this.sol, SOL.clone().add(new Vector3((a - 0.5) * 0.012, (b - 0.5) * 0.012, 0)), this.alcance * 1.25, 17);
    poner(this.ventana, new Vector3(-1.5, 1.7 + (b - 0.5) * 1.6, 2.4 + (c - 0.5) * 2.2), this.alcance);
    const y = Math.sqrt(1 - ((i + 0.5) / n) * 0.97);
    const plano = Math.sqrt(1 - y * y);
    const giro = (a + 0.13) * Math.PI * 2;
    poner(this.cielo, new Vector3(Math.cos(giro) * plano, y * 0.92, Math.abs(Math.sin(giro)) * plano + 0.24), this.alcance);
  }

  /** Dibuja un cuadro: `poner(t)` deja la escena en el instante t (en segundos) y devuelve la cámara. */
  cuadro(t: number, obturador: number, n: number, poner: (t: number) => Toma, ajustes: { halo?: number; exposicion?: number; vineta?: number; cuadro?: number } = {}) {
    const { ancho: w, alto: h } = this;
    const limpiar = this.renderer.autoClear;
    const [derecha, arriba, atras] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < n; i++) {
      const toma = poner(t + ((i + 0.5) / n - 0.5) * obturador);
      this.luces(i, n);
      const cam = this.camara;
      cam.fov = toma.fov;
      cam.position.copy(toma.pos);
      cam.up.set(Math.sin(toma.giro ?? 0), Math.cos(toma.giro ?? 0), 0);
      cam.lookAt(toma.mira);
      if (toma.lente) {
        cam.updateMatrixWorld();
        cam.matrixWorld.extractBasis(derecha, arriba, atras);
        const r = toma.lente * Math.sqrt((i + 0.5) / n);
        const ang = i * 2.39996;
        cam.position.addScaledVector(derecha, r * Math.cos(ang)).addScaledVector(arriba, r * Math.sin(ang));
        cam.lookAt(toma.mira);
      }
      cam.setViewOffset(w, h, halton(i, 2) - 0.5, halton(i, 3) - 0.5, w, h);
      this.renderer.setRenderTarget(this.toma);
      this.renderer.render(this.escena, cam);
      cam.clearViewOffset();
      this.sumar.blendAlpha = 1 / (i + 1);
      this.renderer.autoClear = false;
      this.pintar(this.sumar, this.suma);
      this.renderer.autoClear = limpiar;
    }
    // Halo de los LED y de los brillos.
    const [a, b, c, d] = this.halos;
    const pasar = (de: Texture, a2: WebGLRenderTarget, x: number, y: number, umbral: number) => {
      this.borroso.uniforms.t.value = de;
      this.borroso.uniforms.paso.value.set(x, y);
      this.borroso.uniforms.umbral.value = umbral;
      this.pintar(this.borroso, a2);
    };
    pasar(this.suma.texture, a, 1.5 / a.width, 0, 1.05);
    pasar(a.texture, b, 0, 1.5 / a.height, 0);
    pasar(b.texture, c, 1.3 / c.width, 0, 0);
    pasar(c.texture, d, 0, 1.3 / c.height, 0);
    const u = this.salir.uniforms;
    u.halo.value = ajustes.halo ?? 0.35;
    u.exposicion.value = ajustes.exposicion ?? 1;
    u.vineta.value = ajustes.vineta ?? 0.2;
    u.semilla.value = ((ajustes.cuadro ?? 0) % 97) * 13.7;
    this.pintar(this.salir, null);
    return this.renderer.domElement;
  }
}
