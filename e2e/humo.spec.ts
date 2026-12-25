import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

/** Todas las páginas del sitio construido: cada index.html es una ruta. */
function paginas(): string[] {
  const raiz = new URL('../.vercel/output/static/', import.meta.url).pathname;
  const rutas: string[] = [];
  const recorrer = (dir: string) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (nombre === 'index.html') rutas.push(`/${relative(raiz, dir)}${dir === raiz ? '' : '/'}`.replace('//', '/'));
    }
  };
  recorrer(raiz);
  return rutas.sort();
}

const rutas = paginas();

test('el sitio construido tiene las páginas principales', () => {
  for (const r of ['/', '/closets/', '/cocinas/', '/materiales/', '/disena-tu-mueble/', '/contacto/', '/propuesta/ejemplo-cocina-160x200/']) {
    expect(rutas).toContain(r);
  }
});

for (const ruta of rutas) {
  test(`${ruta} responde, sin errores y con WhatsApp a mano`, async ({ page }) => {
    const errores: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errores.push(m.text());
    });
    page.on('pageerror', (e) => errores.push(e.message));
    // En Vercel este script existe; en el servidor local se reemplaza por uno vacío.
    await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));

    const respuesta = await page.goto(ruta, { waitUntil: 'load' });
    expect(respuesta?.status()).toBe(200);
    await expect(page.locator('.wa-flotante')).toBeVisible();
    await expect(page.locator('.wa-flotante')).toHaveAttribute('href', /^https:\/\/wa\.me\/56933889061/);
    // Recorre la página hasta el final para que carguen las imágenes y visores diferidos.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    await page.waitForTimeout(300);
    expect(errores).toEqual([]);
  });
}

test('una ruta que no existe muestra la página 404', async ({ page }) => {
  const respuesta = await page.goto('/no-existe/');
  expect(respuesta?.status()).toBe(404);
  await expect(page.locator('.wa-flotante')).toBeVisible();
});

/**
 * Registra lo que la página manda a Vercel Web Analytics. El registro sobrevive a la salida hacia
 * WhatsApp, así se comprueba que la consulta se mide antes de dejar la web.
 */
async function medir(page: Page) {
  const eventos: { name: string; data?: Record<string, string> }[] = [];
  await page.exposeFunction('registrarMedicion', (json: string) => {
    const [tipo, datos] = JSON.parse(json) as [string, { name: string; data?: Record<string, string> }];
    if (tipo === 'event') eventos.push({ name: datos.name, data: datos.data });
  });
  await page.addInitScript(() => {
    const w = window as unknown as { va: (...a: unknown[]) => void; registrarMedicion: (j: string) => void };
    w.va = (...a) => void w.registrarMedicion(JSON.stringify(a));
  });
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  return eventos;
}

test('los clics en WhatsApp y el uso del diseñador quedan medidos', async ({ page }) => {
  const eventos = await medir(page);
  await page.goto('/disena-tu-mueble/?utm_source=Instagram');
  await page.waitForTimeout(300);
  expect(eventos).toEqual([]); // cargar la página no cuenta como uso

  // El diseñador: el primer cambio cuenta una sola vez.
  await page.locator('label:has(input[name="mueble"][value="cocina"])').click();
  await page.locator('label:has(input[name="mueble"][value="closet"])').click();
  // El botón flotante, sin abrir WhatsApp de verdad.
  await page.locator('.wa-flotante').evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
  await page.locator('.wa-flotante').click();

  await expect.poll(() => eventos.length).toBe(2);
  expect(eventos).toEqual([
    { name: 'configurador_usado', data: { mueble: 'cocina' } },
    { name: 'clic_whatsapp', data: { origen: 'flotante' } },
  ]);
  expect(await page.evaluate(() => sessionStorage.getItem('mv-origen'))).toBe('instagram');
});

test('la consulta enviada queda medida con el origen de la visita', async ({ page }) => {
  const eventos = await medir(page);
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
  await page.goto('/?utm_source=marketplace');
  await page.goto('/disena-tu-mueble/');
  await page.getByLabel('Nombre', { exact: true }).fill('Prueba');
  await page.getByLabel('Comuna', { exact: true }).fill('Maipú');
  await page.getByLabel('Celular', { exact: true }).fill('9 1234 5678');
  await page.getByRole('button', { name: 'Enviar por WhatsApp' }).click();
  await page.waitForURL(/wa\.me/);
  expect(eventos).toContainEqual({ name: 'consulta_enviada', data: { mueble: 'closet', origen: 'marketplace' } });
});

test('al volver atrás al diseñador, el precio y el mensaje corresponden a lo que se ve', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  // Sin caché de ida y vuelta, como pasa en muchos celulares: el navegador repone el formulario y el script parte de nuevo.
  await page.route('**/disena-tu-mueble/', async (r) => {
    const respuesta = await r.fetch();
    await r.fulfill({ response: respuesta, headers: { ...respuesta.headers(), 'cache-control': 'no-store' } });
  });
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));

  await page.goto('/disena-tu-mueble/');
  const ancho = page.locator('[data-medida="anchoCm"] input[type="number"]');
  await ancho.fill('280');
  await ancho.blur();
  await page.locator('label:has(input[name="puertas"][value="correderas"])').click();
  // Un modelo distinto del que viene marcado, para comprobar que también se relee al volver.
  await elegir(page, 'modeloTirador', 'arco');
  await elegir(page, 'acabadoTirador', 'negro-mate');
  const rango = page.locator('[data-rango]').first();
  await expect(rango).not.toHaveText('');
  const elegido = await rango.textContent();

  await page.goto('/contacto/');
  await page.goBack();
  await expect(ancho).toHaveValue('280');
  await expect(rango).toHaveText(elegido!);

  await page.getByLabel('Nombre', { exact: true }).fill('Prueba');
  await page.getByLabel('Comuna', { exact: true }).fill('Ñuñoa');
  await page.getByLabel('Celular', { exact: true }).fill('9 1234 5678');
  await page.getByRole('button', { name: 'Enviar por WhatsApp' }).click();
  await page.waitForURL(/wa\.me/);
  const texto = new URL(page.url()).searchParams.get('text') ?? '';
  expect(texto).toContain('280 × 240');
  expect(texto).toContain('Puertas correderas');
  expect(texto).toContain('Tiradores: Arco en Negro mate');
});

/**
 * Marca una muestra o un botón segmentado como lo haría una persona: la lleva bajo el visor 3D, que en
 * el celular queda fijo arriba, y toca su etiqueta.
 */
async function elegir(page: Page, nombre: string, valor: string) {
  const etiqueta = page.locator(`label:has(input[name="${nombre}"][value="${valor}"])`);
  await etiqueta.evaluate((el) => {
    const tapa = document.querySelector<HTMLElement>('.escenario')?.offsetHeight ?? 0;
    window.scrollBy(0, el.getBoundingClientRect().top - tapa - 16);
  });
  await etiqueta.click();
  await expect(etiqueta.locator('input')).toBeChecked();
}

async function enviarConsulta(page: Page): Promise<string> {
  await page.getByLabel('Nombre', { exact: true }).fill('Prueba');
  await page.getByLabel('Comuna', { exact: true }).fill('Ñuñoa');
  await page.getByLabel('Celular', { exact: true }).fill('9 1234 5678');
  await page.getByRole('button', { name: 'Enviar por WhatsApp' }).click();
  await page.waitForURL(/wa\.me/);
  return new URL(page.url()).searchParams.get('text') ?? '';
}

test('la cocina viaja con sus materiales reales', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
  await page.goto('/disena-tu-mueble/');

  await elegir(page, 'mueble', 'cocina');
  await elegir(page, 'colorCocinaFamilia', 'madera');
  await elegir(page, 'colorCocina', 'roble-santana');
  await page.locator('select[name="lineaCubierta"]').selectOption('cuarzo');
  await elegir(page, 'disenoCubierta', 'calacatta-soft');
  await elegir(page, 'modeloTirador', 'boton-redondo');
  await elegir(page, 'acabadoTirador', 'cobre');

  const texto = await enviarConsulta(page);
  expect(texto).toContain('Color: Roble Santana');
  expect(texto).toContain('Cubierta: Calacatta Soft (cuarzo)');
  expect(texto).toContain('Tiradores: Botón redondo en Cobre');
});

test('los selectores de materiales caben en el celular y avisan las formas referenciales', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.goto('/disena-tu-mueble/');
  const nota = page.getByText('Forma referencial', { exact: false });
  await expect(nota).toBeHidden();

  await elegir(page, 'mueble', 'cocina');
  await page.locator('select[name="lineaCubierta"]').selectOption('fintop-plus-30');
  await elegir(page, 'modeloTirador', 'concha-clasica');
  for (const familia of ['unicolor', 'madera', 'diseno']) await elegir(page, 'colorCocinaFamilia', familia);
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(390);
  // Los cuarzos traen los nombres más largos ("Green Apple Pulido").
  await page.locator('select[name="lineaCubierta"]').selectOption('cuarzo');
  await expect(page.getByText('Green Apple Pulido')).toBeVisible();
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(390);

  await elegir(page, 'modeloTirador', 'milano');
  await expect(nota).toBeVisible();
  await elegir(page, 'modeloTirador', 'tirador-oculto');
  await expect(nota).toBeHidden();
  await expect(page.locator('input[name="acabadoTirador"]').first()).toBeHidden();
});

test('una cocina con aéreos y cuerpo de otro color viaja completa, y el precio usa el promedio', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
  await page.goto('/disena-tu-mueble/');
  await elegir(page, 'mueble', 'cocina');
  await elegir(page, 'colorCocina', 'gris-grafito');
  const rango = page.locator('[data-rango]').first();
  const unColor = await rango.textContent();
  const casilla = page.locator('label:has(input[name="colorCocinaAereosOtro"])');
  await casilla.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await casilla.click();
  await elegir(page, 'colorCocinaAereos', 'blanco');
  await expect(rango).not.toHaveText(unColor!);
  const texto = await enviarConsulta(page);
  expect(texto).toContain('Color: Gris Grafito');
  expect(texto).toContain('Color de los aéreos: Blanco');
});

test('el diseñador muestra las 18 manillas con dibujo y guarda la imagen del diseño', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.goto('/disena-tu-mueble/');
  const dibujos = page.locator('.manilla img');
  await expect(dibujos).toHaveCount(18);
  await dibujos.last().scrollIntoViewIfNeeded();
  await expect.poll(() => dibujos.evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.complete && !i.naturalWidth).length)).toBe(0);
  const guardar = page.getByRole('button', { name: 'Guardar imagen' });
  await expect(guardar).toBeVisible({ timeout: 20_000 });
  // Sin menú de compartir, como en el computador: baja el archivo.
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  const bajada = page.waitForEvent('download');
  await guardar.click();
  expect((await bajada).suggestedFilename()).toBe('mavimuebles-closet.jpg');
});

test('una combinación de la portada abre el diseñador con esos materiales puestos', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
  await page.goto('/');
  const probador = page.locator('[data-probador]');
  await probador.scrollIntoViewIfNeeded();
  await probador.getByRole('radio', { name: 'Verde y roble' }).check({ force: true });
  const ficha = probador.locator('[data-ficha]:visible');
  await expect(ficha).toHaveCount(1);
  await expect(ficha).toContainText('Verde Boreal');
  await ficha.getByRole('link', { name: 'Diseñar con estos materiales' }).click();
  await page.waitForURL('**/disena-tu-mueble/**');
  await expect(page.locator('input[name="colorCocina"]:checked')).toHaveValue('verde-boreal');
  await expect(page.locator('input[name="colorCocinaAereosOtro"]')).toBeChecked();
  // La dirección queda limpia: al volver con "Atrás" manda lo que la persona dejó elegido.
  expect(new URL(page.url()).search).toBe('');
  const texto = await enviarConsulta(page);
  expect(texto).toContain('Color de los aéreos: Roble Santana');
  expect(texto).toContain('Calacatta Soft');
  expect(texto).toContain('Barra tubular en Dorado cepillado');
});

test('un enlace con valores que no existen deja el diseñador como siempre', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.goto('/disena-tu-mueble/?mueble=cocina&colorCocina=rosado&muroACm=99999&utm_source=instagram');
  await expect(page.locator('input[name="mueble"]:checked')).toHaveValue('cocina');
  await expect(page.locator('input[name="colorCocina"]:checked')).toHaveValue('blanco');
  await expect(page.locator('[data-medida="muroACm"] input[type="number"]')).toHaveValue('450');
  expect(new URL(page.url()).search).toBe('?utm_source=instagram');
});

test('Clósets y Cocinas muestran las 49 melaminas reales por familia y las cubiertas Fintop y de cuarzo', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  for (const ruta of ['/closets/', '/cocinas/']) {
    await page.goto(ruta);
    await expect(page.locator('.color')).toHaveCount(49);
    for (const familia of ['Unicolores', 'Maderas', 'Diseños']) {
      await expect(page.getByRole('heading', { name: familia, exact: true })).toBeVisible();
    }
    await expect(page.getByText('(tono por confirmar)').first()).toBeVisible();
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await expect(page.getByText(/Cubierta Fintop \(4 líneas\) o de cuarzo/)).toBeVisible();
});
