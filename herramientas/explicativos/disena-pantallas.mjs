/**
 * Fotografía el diseñador real de la web, paso a paso, para el video "Comienza a diseñar" (disena.ts).
 *   npm run build && node e2e/servidor.mjs &   y después
 *   node herramientas/explicativos/disena-pantallas.mjs <carpeta> [escena,escena…]
 * Cada foto espera a que el 3D termine de afinar sombras, así el video se ve como en un teléfono bueno.
 * Deja las fotos y, en <escena>.json, dónde toca el dedo en cada una. Los datos de la consulta son inventados.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const base = process.env.WEB ?? 'http://localhost:4322';
const carpeta = process.argv[2];
mkdirSync(carpeta, { recursive: true });
const PANTALLA = { width: 390, height: 690 };
/** Deja a la vista las filas de colores que se tocan. */
const BAJAR_COLORES = 430;
const suave = (k) => k * k * (3 - 2 * k);
const mezclar = (a, b, k) => a + (b - a) * k;

async function abrir(escena) {
  const navegador = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const p = await navegador.newPage({ viewport: PANTALLA, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'es-CL' });
  p.on('pageerror', (e) => console.error('ERROR', e.message));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    const ahora = performance.now.bind(performance);
    performance.now = () => ahora() / 20; // el render final tiene un tope de tiempo pensado para un teléfono
  });
  // El visor no se asoma hacia afuera: se le agrega una manija para moverlo cuadro por cuadro.
  await p.route('**/_astro/escena.*.js', async (r) => {
    const respuesta = await r.fetch();
    const texto = await respuesta.text();
    const con = texto.replace(/cuadro=([a-z])=>\{if\(this\.agendado=0/, 'cuadro=$1=>{if(window.visor3d=this,this.agendado=0');
    if (con === texto) throw new Error('El visor cambió: no se encontró dónde poner la manija.');
    await r.fulfill({ response: respuesta, body: con });
  });
  const fotos = [];
  const t = {
    p,
    async entrar(mueble = 'cocina-l') {
      await p.goto(`${base}/disena-tu-mueble/`);
      await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important} .wa-flotante{display:none!important} ::-webkit-scrollbar{display:none}' });
      if (!mueble) return;
      await p.locator(`[data-mueble="${mueble}"]`).click();
      await p.waitForFunction(() => window.visor3d, null, { timeout: 20_000 });
      await p.evaluate(() => {
        const v = window.visor3d;
        v.ponerNivel('alta');
        v.medidor = { cuadro: () => false };
        v.agendar = () => {};
        window.reloj = 1000;
      });
      await t.avanzar(1);
    },
    /** Deja pasar cuadros del visor (1/30 s cada uno), sin afinar. */
    avanzar: (n) => p.evaluate((n) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
      for (let i = 0; i < n; i++) window.visor3d.cuadro((window.reloj += 1000 / 30));
      ok();
    }))), n),
    /** Gira la vista: ángulo y altura en radianes desde donde está el mueble. */
    girar: (giro, altura) => p.evaluate(([giro, altura]) => {
      const v = window.visor3d;
      v.vistaActual = 'libre';
      const m = v.controles.target;
      const dir = v.camara.position.clone().set(Math.sin(giro) * Math.cos(altura), Math.sin(altura), Math.cos(giro) * Math.cos(altura));
      const { centro, distancia } = v.encuadre(dir);
      m.copy(centro);
      v.camara.position.copy(centro).addScaledVector(dir, distancia);
      v.camara.lookAt(centro);
      v.controles.update();
      v.sucio = true;
    }, [giro, altura]),
    angulo: () => p.evaluate(() => {
      const v = window.visor3d;
      const d = v.camara.position.clone().sub(v.controles.target).normalize();
      return [Math.atan2(d.x, d.z), Math.asin(d.y)];
    }),
    /** Una foto de la pantalla; `tomas` es cuánto se afina la sombra y `toque`, dónde está el dedo. */
    async foto(tomas = 24, datos = {}) {
      if (tomas) {
        await p.evaluate((n) => {
          const v = window.visor3d;
          v.sucio = true;
          v.cuadro((window.reloj += 1000 / 30));
          for (let i = 0; i < n; i++) { v.tomaLenta = false; v.afinar(); }
        }, tomas);
      }
      const nombre = `${escena}-${String(fotos.length).padStart(3, '0')}.jpg`;
      await p.screenshot({ path: join(carpeta, nombre), type: 'jpeg', quality: 93 });
      fotos.push({ foto: nombre, ...datos });
    },
    async centro(loc) {
      const c = await loc.boundingBox();
      return [c.x + c.width / 2, c.y + c.height / 2];
    },
    seccion: async (s, bajar = 0) => {
      await p.locator(`[data-tab=${s}]`).click();
      await p.evaluate((y) => (document.querySelector('[data-panel]').scrollTop = y), bajar);
    },
    color: (clave) => p.locator(`[data-seccion=colores] label:has(input[name=color][value="${clave}"])`).first(),
    cerrar: async () => {
      writeFileSync(join(carpeta, `${escena}.json`), JSON.stringify(fotos));
      await navegador.close();
      console.log(escena, fotos.length, 'fotos');
    },
  };
  return t;
}

/** La cocina ya elegida: verde boreal con barra dorada, en la vista de inicio. */
async function vestida(t) {
  await t.entrar();
  const { p } = t;
  await t.seccion('colores', BAJAR_COLORES);
  await t.color('verde-boreal').click();
  await t.seccion('manillas', 0);
  for (const v of ['modeloTirador][value="barra-tubular', 'acabadoTirador][value="dorado-cepillado']) await p.locator(`label:has(input[name=${v}"])`).first().click();
  await t.seccion('colores', BAJAR_COLORES);
  await p.locator('[data-vista=inicial]').click();
  await t.avanzar(25);
}

const ESCENAS = {
  /** Gancho: los colores cambian al tocarlos. */
  async gancho(t) {
    await t.entrar();
    await t.seccion('colores', 366); // las dos filas que se tocan, enteras
    for (const c of [null, 'terracota-charyn', 'pacifico', 'verde-glaciar', 'verde-boreal']) {
      if (c) await t.color(c).click();
      await t.avanzar(2);
      await t.foto(48, c ? { toque: await t.centro(t.color(c).locator('span, img, i').first()) } : {});
    }
  },

  /** La lista de muebles, entera: el video la recorre. */
  async lista(t) {
    await t.entrar(null);
    const { p } = t;
    await p.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode().catch(() => {}); } });
    await p.screenshot({ path: join(carpeta, 'lista-000.jpg'), type: 'jpeg', quality: 93, fullPage: true });
    const pegado = await p.evaluate(() => getComputedStyle(document.querySelector('.cabecera')).position);
    writeFileSync(join(carpeta, 'lista.json'), JSON.stringify([{ foto: 'lista-000.jpg', toque: await t.centro(p.locator('[data-mueble="cocina-l"]')), cabecera: pegado }]));
  },

  /** El largo del muro sube y baja con el dedo, con las medidas a la vista. */
  async medidas(t) {
    await t.entrar();
    const { p } = t;
    await t.foto(48, { toque: await t.centro(p.locator('[data-tab=medidas]')) });
    await p.locator('[data-accion=cotas]').click();
    await t.seccion('medidas', 100);
    const barra = p.locator('[data-medida="largo-a"] input[type=range]');
    const c = await barra.boundingBox();
    const poner = async (v) => {
      await barra.evaluate((e, v) => { e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      await t.avanzar(1);
      const [min, max] = await barra.evaluate((e) => [Number(e.min), Number(e.max)]);
      return [c.x + 8 + ((v - min) / (max - min)) * (c.width - 16), c.y + c.height / 2];
    };
    await t.foto(48, { toque: await poner(300) });
    const ir = async (a, b, n) => {
      for (let i = 1; i <= n; i++) await t.foto(16, { toque: await poner(Math.round(mezclar(a, b, suave(i / n)))) });
    };
    await ir(300, 236, 20);
    await ir(236, 420, 36);
    await ir(420, 300, 16);
  },

  /** Un color y una manilla; la vista se acerca sola a la manilla. */
  async colores(t) {
    await t.entrar();
    const { p } = t;
    await t.seccion('medidas', 100);
    await t.avanzar(1);
    await t.foto(40, { toque: await t.centro(p.locator('[data-tab=colores]')) });
    await t.seccion('colores', BAJAR_COLORES);
    await t.avanzar(1);
    await t.foto(40);
    await t.color('verde-boreal').click();
    await t.avanzar(2);
    await t.foto(48, { toque: await t.centro(t.color('verde-boreal').locator('span, img, i').first()) });
    await t.seccion('manillas', 0);
    await t.avanzar(1);
    await t.foto(40, { toque: await t.centro(p.locator('[data-tab=manillas]')) });
    const modelo = p.locator('label:has(input[name=modeloTirador][value="barra-tubular"])').first();
    const ver = async (loc, y) => { const b = await loc.boundingBox(); await p.evaluate((d) => (document.querySelector('[data-panel]').scrollTop += d), b.y - y); };
    await ver(modelo, 395);
    await t.foto(40, { toque: await t.centro(modelo) });
    // La web se acerca sola a la manilla; aquí se recorre ese mismo camino foto por foto.
    const camara = () => p.evaluate(() => { const v = window.visor3d; return [v.camara.position.toArray(), v.controles.target.toArray()]; });
    const antes = await camara();
    await modelo.click();
    await p.waitForTimeout(400);
    await t.avanzar(25);
    const cerca = await camara();
    for (let i = 1; i <= 20; i++) {
      await p.evaluate(([a, b, k]) => {
        const v = window.visor3d;
        v.camara.position.fromArray(a[0].map((x, i) => x + (b[0][i] - x) * k));
        v.controles.target.fromArray(a[1].map((x, i) => x + (b[1][i] - x) * k));
        v.controles.update();
      }, [antes, cerca, suave(i / 20)]);
      await t.foto(16);
    }
    const dorado = p.locator('label:has(input[name=acabadoTirador][value="dorado-cepillado"])').first();
    await ver(dorado, 420);
    await t.foto(48, { toque: await t.centro(dorado) });
    await dorado.click();
    await p.waitForTimeout(200);
    await t.avanzar(25);
    await t.foto(48, { toque: await t.centro(dorado) });
  },

  /** Se abren las puertas y se gira. */
  async dentro(t) {
    await vestida(t);
    const { p } = t;
    const abrir = p.locator('[data-accion=abrir]');
    const toque = await t.centro(abrir);
    await t.foto(48, { toque });
    await abrir.click();
    for (let i = 0; i < 18; i++) { await t.avanzar(1); await t.foto(16, { toque }); }
    const [g, a] = await t.angulo();
    const dedo = [300, 190];
    const N = 54;
    for (let i = 1; i <= N; i++) {
      // Va a la derecha, mira de costado y vuelve a una vista buena para el render.
      const k = i / N;
      const giro = k < 0.6 ? mezclar(g, 1.02, suave(k / 0.6)) : mezclar(1.02, 0.5, suave((k - 0.6) / 0.4));
      await t.girar(giro, mezclar(a, 0.27, suave(k)));
      await t.foto(16, { toque: [dedo[0] - (giro - g) * 260, dedo[1] + 14 * k] });
    }
    await abrir.click();
    for (let i = 0; i < 14; i++) { await t.avanzar(1); await t.foto(16); }
    await t.avanzar(8);
    const render = p.locator('[data-accion=render]');
    await t.foto(48, { toque: await t.centro(render) });
  },

  /** El render, hecho por la misma web desde la vista en que quedó "dentro". Demora unos minutos. */
  async render(t) {
    await vestida(t);
    const { p } = t;
    await t.girar(0.5, 0.27);
    await t.foto(8);
    await p.evaluate(() => {
      delete window.visor3d.agendar;
      setTimeout(() => document.querySelector('[data-accion=render]').click(), 50);
    });
    await p.waitForFunction(() => !document.querySelector('[data-render-botones]').hidden, null, { timeout: 500_000, polling: 1000 });
    await p.waitForTimeout(300);
    await t.foto(0);
  },

  /** El resumen y la consulta que llega por WhatsApp. */
  async enviar(t) {
    await vestida(t);
    const { p } = t;
    await t.foto(48, { toque: await t.centro(p.locator('[data-accion=resumen]')) });
    await p.locator('[data-accion=resumen]').click();
    await t.foto(0);
    for (const [n, v] of [['nombre', 'Camila'], ['comuna', 'Maipú'], ['telefono', '9 1234 5678']]) await p.locator(`#consulta-${n}`).fill(v);
    await p.evaluate(() => document.activeElement.blur());
    const hasta = await p.evaluate(() => { const c = document.querySelector('.resumen__cuerpo'); return c.scrollHeight - c.clientHeight; });
    for (let i = 1; i <= 24; i++) {
      await p.evaluate((y) => (document.querySelector('.resumen__cuerpo').scrollTop = y), hasta * suave(i / 24));
      await t.foto(0);
    }
    await t.foto(0, { toque: await t.centro(p.locator('[data-formulario] button[type=submit]')) });
  },
};

const cuales = (process.argv[3] ?? Object.keys(ESCENAS).join(',')).split(',');
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let n = cuales.shift(); n; n = cuales.shift()) {
      const t = await abrir(n);
      await ESCENAS[n](t);
      if (n === 'lista') { console.log('lista 1 foto'); await t.p.context().browser().close(); } else await t.cerrar();
    }
  }),
);
