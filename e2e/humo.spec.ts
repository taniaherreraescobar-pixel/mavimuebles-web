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
  for (const r of ['/', '/closets/', '/cocinas/', '/materiales/', '/disena-tu-mueble/', '/contacto/', '/quienes-somos/', '/propuesta/ejemplo-cocina-160x200/']) {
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
    await page.waitForTimeout(400);
    // Siempre hay un WhatsApp en pantalla, y el botón flotante no tapa a otro.
    const aMano = await page.locator('a[href^="https://wa.me/56933889061"]').evaluateAll((enlaces) =>
      enlaces
        .filter((a) => getComputedStyle(a).visibility === 'visible')
        .map((a) => ({ flotante: a.classList.contains('wa-flotante'), ...(a.getBoundingClientRect().toJSON() as DOMRect) }))
        .filter((c) => c.width > 0 && c.top < innerHeight && c.bottom > 0),
    );
    expect(aMano.length).toBeGreaterThan(0);
    const flotante = aMano.find((c) => c.flotante);
    const tapados = aMano.filter((c) => flotante && !c.flotante && c.right > flotante.left && c.left < flotante.right && c.bottom > flotante.top && c.top < flotante.bottom);
    expect(tapados).toEqual([]);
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

test('el botón flotante de WhatsApp vuelve al bajar por la portada', async ({ page }) => {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.goto('/');
  await expect(page.locator('.wa-flotante')).toBeHidden();
  await page.locator('#titulo-trabajos').scrollIntoViewIfNeeded();
  await expect(page.locator('.wa-flotante')).toBeVisible();
});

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

  // Partir un mueble cuenta una sola vez, aunque después cambie de mueble.
  await partir(page, 'cocina-lineal');
  await page.getByRole('button', { name: 'Volver a elegir mueble' }).click();
  await partir(page, 'closet');
  await page.goBack();
  // El botón flotante, sin abrir WhatsApp de verdad.
  await page.locator('.wa-flotante').evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
  await page.locator('.wa-flotante').click();

  await expect.poll(() => eventos.length).toBe(2);
  expect(eventos).toEqual([
    { name: 'configurador_usado', data: { mueble: 'cocina-lineal' } },
    { name: 'clic_whatsapp', data: { origen: 'flotante' } },
  ]);
  expect(await page.evaluate(() => sessionStorage.getItem('mv-origen'))).toBe('instagram');
});

/** Página del diseñador sin salir a internet: la medición, WhatsApp y el registro responden vacío. */
async function sinRed(page: Page) {
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
}

/** Elige un mueble de la lista, como lo haría una persona. */
async function partir(page: Page, mueble: string) {
  await page.locator(`[data-mueble="${mueble}"]`).click();
  await expect(page.locator('[data-editor]')).toBeVisible();
}

const parte = (page: Page, nombre: string) => page.getByRole('tab', { name: nombre, exact: true }).click();

/** Marca una muestra o un botón segmentado tocando su etiqueta. */
async function elegir(page: Page, nombre: string, valor: string) {
  const etiqueta = page.locator(`label:has(input[name="${nombre}"][value="${valor}"])`);
  await etiqueta.click();
  await expect(etiqueta.locator('input')).toBeChecked();
}

/** El panel cabe en el celular, sin desplazarse hacia el lado. */
async function sinDesborde(page: Page) {
  const [ancho, contenido] = await page.locator('[data-panel]').evaluate((p) => [p.clientWidth, p.scrollWidth]);
  expect(contenido).toBeLessThanOrEqual(ancho);
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(390);
}

async function enviarConsulta(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Resumen', exact: true }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Prueba');
  await page.getByLabel('Comuna', { exact: true }).fill('Ñuñoa');
  await page.getByLabel('Celular', { exact: true }).fill('9 1234 5678');
  await page.getByRole('button', { name: 'Enviar por WhatsApp' }).click();
  await page.waitForURL(/wa\.me/);
  return new URL(page.url()).searchParams.get('text') ?? '';
}

test('la consulta enviada queda medida con el origen de la visita', async ({ page }) => {
  const eventos = await medir(page);
  await page.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }));
  await page.route('**/api/consulta', (r) => r.fulfill({ status: 204 }));
  await page.goto('/?utm_source=marketplace');
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await enviarConsulta(page);
  expect(eventos).toContainEqual({ name: 'consulta_enviada', data: { mueble: 'closet', origen: 'marketplace' } });
});

test('se pueden diseñar todos los muebles, y ninguna parte del diseñador muestra precios', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  const claves = await page.locator('[data-mueble]').evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.mueble!));
  expect(claves).toHaveLength(13);
  for (const clave of claves) {
    await partir(page, clave);
    for (const t of await page.getByRole('tab').all()) {
      await t.click();
      await sinDesborde(page);
    }
    await page.getByRole('button', { name: 'Resumen', exact: true }).click();
    const texto = await page.locator('[data-editor]').innerText();
    expect(texto).not.toMatch(/\$\s?\d|rango de precio|referencial\. El valor/i);
    await expect(page.locator('[data-incluye] li').first()).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page.goBack();
    await expect(page.locator('[data-elegir]')).toBeVisible();
  }
});

test('las tarjetas del diseñador tienen todas su dibujo', async ({ page }) => {
  await sinRed(page);
  const rotos: string[] = [];
  page.on('response', (r) => r.status() === 404 && rotos.push(r.url()));
  await page.goto('/disena-tu-mueble/');
  for (const clave of await page.locator('[data-mueble]').evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.mueble!))) {
    await partir(page, clave);
    await parte(page, 'Módulos');
    const modulos = await page.locator('.plano__modulo').count();
    for (let i = 0; i < modulos; i++) {
      await page.locator('.plano__modulo').nth(i).click();
      await page.locator('.tarjeta img').evaluateAll((l) => Promise.all((l as HTMLImageElement[]).map((i) => ((i.loading = 'eager'), i.decode().catch(() => {})))));
      expect(await page.locator('.tarjeta img').evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => !i.naturalWidth).map((i) => i.src))).toEqual([]);
    }
    await page.goBack();
  }
  expect(rotos).toEqual([]);
});

test('agregar, mover, angostar y quitar módulos queda en el diseño, y se puede deshacer', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'escritorio');
  await parte(page, 'Módulos');
  const plano = page.locator('.plano__modulo');
  const anchos = () => plano.locator('b').allTextContents();
  const antes = await anchos();

  await page.locator('.tarjeta[data-clave="cajonera"]').click();
  await expect(plano).toHaveCount(antes.length + 1);
  await page.getByRole('button', { name: 'Mover a la izquierda' }).click();
  await expect(plano.nth(antes.length - 1)).toHaveAttribute('aria-pressed', 'true');
  const ancho = page.locator('[data-medida="ancho"] input[type="number"]');
  await ancho.fill('30');
  await ancho.press('Enter');
  await expect(plano.nth(antes.length - 1).locator('b')).not.toHaveText('60');
  await page.getByRole('button', { name: 'Más: Cajones' }).click();
  await expect(page.locator('[data-contador="cantidad"] output')).toHaveText('4');
  await page.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(plano).toHaveCount(antes.length);
  expect(await anchos()).toEqual(antes);

  const deshacer = page.getByRole('button', { name: 'Deshacer' });
  await deshacer.click();
  await expect(plano).toHaveCount(antes.length + 1);
  while (await deshacer.isEnabled()) await deshacer.click();
  expect(await anchos()).toEqual(antes);
});

test('el clóset suma cajones con repisas, doble barra y espacio para TV', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await parte(page, 'Módulos');
  const cantidad = page.locator('[data-contador="cantidad"] output');
  const repisas = page.locator('[data-contador="repisas"] output');

  await page.locator('.tarjeta[data-clave="cajones-repisas"]').click();
  await expect(repisas).toHaveText('4');
  // Más cajones dejan menos alto: las repisas que no caben se quitan solas.
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Más: Cajones' }).click();
  await expect(cantidad).toHaveText('6');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Menos: Repisas' }).click();
  await expect(repisas).toHaveText('2');

  await page.locator('.tarjeta[data-clave="doble-barra"]').click();
  await expect(cantidad).toHaveCount(0);
  await page.locator('.tarjeta[data-clave="tv"]').click();
  await expect(cantidad).toHaveText('3');
  await expect(page.getByText('no va incluida')).toBeVisible();
  await parte(page, 'Medidas');
  await page.getByText('Correderas', { exact: true }).click();
  await parte(page, 'Módulos');
  await expect(page.getByText('la TV queda detrás de las hojas')).toBeVisible();
});

test('tocar un módulo en el 3D abre sus opciones', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await expect(page.locator('[data-cargando]')).toBeHidden({ timeout: 20_000 });
  await page.waitForTimeout(500);
  const { x, y, width, height } = (await page.locator('.lienzo canvas').boundingBox())!;
  await page.mouse.click(x + width * 0.4, y + height * 0.5);
  await expect(page.getByRole('tab', { name: 'Módulos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.plano__modulo[aria-pressed="true"]')).toHaveCount(1);
});

test('al volver atrás o recargar, el diseño y el mensaje corresponden a lo que se ve', async ({ page }) => {
  await sinRed(page);
  // Sin caché de ida y vuelta, como pasa en muchos celulares: la página parte de nuevo.
  await page.route('**/disena-tu-mueble/', async (r) => {
    const respuesta = await r.fetch();
    await r.fulfill({ response: respuesta, headers: { ...respuesta.headers(), 'cache-control': 'no-store' } });
  });
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await parte(page, 'Medidas');
  const ancho = page.locator('[data-medida="largo-a"] input[type="number"]');
  await ancho.fill('280');
  await ancho.blur();
  await page.locator('label:has(input[value="correderas"])').click();
  await parte(page, 'Manillas');
  await elegir(page, 'modeloTirador', 'arco');
  await elegir(page, 'acabadoTirador', 'negro-mate');

  // Se va justo después del último cambio, antes de que alcance a guardarse solo.
  await page.goto('/contacto/');
  await page.goBack();
  await parte(page, 'Medidas');
  await expect(ancho).toHaveValue('280');
  await page.reload();
  await parte(page, 'Medidas');
  await expect(ancho).toHaveValue('280');

  const texto = await enviarConsulta(page);
  expect(texto).toContain('280 × 240');
  expect(texto.toLowerCase()).toContain('puertas correderas');
  expect(texto).toContain('Arco en Negro mate');
  expect(texto).not.toMatch(/\$\s?\d|rango/i);

  // El enlace que viaja en el mensaje abre el mismo diseño.
  await page.goto(`/disena-tu-mueble/${texto.match(/#d=\S+/)![0]}`);
  await parte(page, 'Medidas');
  await expect(ancho).toHaveValue('280');
});

test('un diseño empezado se puede seguir desde la lista de muebles', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  const seguir = page.locator('[data-seguir]');
  await expect(seguir).toBeHidden();
  await partir(page, 'repisas');
  await parte(page, 'Colores');
  await elegir(page, 'colorFamilia', 'unicolor');
  await elegir(page, 'color', 'verde-boreal');
  await page.goto('/');
  await page.goto('/disena-tu-mueble/');
  await expect(seguir).toContainText('Repisas');
  await seguir.click();
  await parte(page, 'Colores');
  await expect(page.locator('input[name="color"]:checked')).toHaveValue('verde-boreal');
});

test('la cocina viaja con sus materiales reales, y los aéreos de otro color', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'cocina-lineal');
  await parte(page, 'Colores');
  await elegir(page, 'colorFamilia', 'madera');
  await elegir(page, 'color', 'roble-santana');
  await page.locator('[data-partes] label:has(input[value="aereos"])').click();
  await elegir(page, 'colorFamilia', 'unicolor');
  await elegir(page, 'color', 'blanco');
  await parte(page, 'Cubierta');
  await page.locator('select[name="lineaCubierta"]').selectOption('cuarzo');
  await elegir(page, 'disenoCubierta', 'calacatta-soft');
  await parte(page, 'Manillas');
  await elegir(page, 'modeloTirador', 'boton-redondo');
  await elegir(page, 'acabadoTirador', 'cobre');

  const texto = await enviarConsulta(page);
  expect(texto).toContain('Color: Roble Santana');
  expect(texto).toContain('Color de los aéreos: Blanco');
  expect(texto).toContain('Calacatta Soft (cuarzo)');
  expect(texto).toContain('Botón redondo en Cobre');
});

test('los selectores de materiales caben en el celular y avisan las formas referenciales', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'cocina-l');
  await parte(page, 'Colores');
  for (const familia of ['madera', 'diseno', 'unicolor']) {
    await elegir(page, 'colorFamilia', familia);
    await sinDesborde(page);
  }
  await parte(page, 'Cubierta');
  for (const linea of ['fintop-plus-30', 'cuarzo']) {
    await page.locator('select[name="lineaCubierta"]').selectOption(linea);
    await sinDesborde(page);
  }
  // Los cuarzos traen los nombres más largos.
  await expect(page.getByText('Green Apple Pulido')).toBeVisible();

  await parte(page, 'Manillas');
  await sinDesborde(page);
  const nota = page.getByText('Forma referencial', { exact: false });
  await elegir(page, 'modeloTirador', 'concha-clasica');
  await elegir(page, 'modeloTirador', 'milano');
  await expect(nota).toBeVisible();
  await elegir(page, 'modeloTirador', 'tirador-oculto');
  await expect(nota).toBeHidden();
  await expect(page.locator('input[name="acabadoTirador"]').first()).toBeHidden();
});

test('el diseñador muestra las 18 manillas con dibujo y guarda la imagen del diseño', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await parte(page, 'Manillas');
  const dibujos = page.locator('.manilla img');
  await expect(dibujos).toHaveCount(18);
  await dibujos.last().scrollIntoViewIfNeeded();
  await expect.poll(() => dibujos.evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.complete && !i.naturalWidth).length)).toBe(0);
  await expect(page.locator('[data-cargando]')).toBeHidden({ timeout: 20_000 });
  // Sin menú de compartir, como en el computador: baja el archivo.
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  const bajada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ver render' }).click();
  await page.getByRole('button', { name: 'Guardar imagen' }).click({ timeout: 90_000 });
  expect((await bajada).suggestedFilename()).toBe('mavimuebles-closet.jpg');
});

test('una cocina con la esquina al otro lado y una ventana llega así en la consulta', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'cocina-l');
  await parte(page, 'Medidas');
  await page.getByText('A la derecha', { exact: true }).click();
  await expect(page.locator('[data-medida="largo-c"]')).toBeVisible();
  await parte(page, 'Ventanas');
  await page.getByRole('checkbox', { name: 'Ventana en el muro lateral' }).check();
  const ancho = page.locator('[data-medida="ventana-c-ancho"] input[type="number"]');
  await ancho.fill('90');
  await ancho.blur();
  await sinDesborde(page);
  const texto = await enviarConsulta(page);
  expect(texto).toMatch(/Ventana en el muro lateral: 90 × 100 cm/);
  expect(texto).toMatch(/Muro lateral[^\n]*\n1\. Esquinero/);
  // Un clóset no tiene esa parte.
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'closet');
  await expect(page.getByRole('tab', { name: 'Ventanas' })).toBeHidden();
});

test('el render se puede cancelar, y al terminar lleva a la cotización', async ({ page }) => {
  test.setTimeout(150_000);
  await sinRed(page);
  await page.goto('/disena-tu-mueble/');
  await partir(page, 'cocina-u');
  await expect(page.locator('[data-cargando]')).toBeHidden({ timeout: 20_000 });
  const ver = page.getByRole('button', { name: 'Ver render' });
  await ver.click();
  await expect(page.locator('[data-render-marco] canvas')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Cerrar el render' }).click();
  await expect(page.locator('[data-render]')).toBeHidden();
  // El visor vuelve a quedar como estaba.
  await expect.poll(() => page.locator('[data-visor] canvas').evaluate((c) => c.style.visibility)).toBe('');
  await ver.click();
  await expect(page.getByText('Imagen referencial. Los artefactos y la decoración no van incluidos.')).toBeVisible();
  await page.getByRole('button', { name: 'Pedir cotización' }).click({ timeout: 120_000 });
  await expect(page.locator('[data-resumen]')).toBeVisible();
});

test('una combinación de la portada abre el diseñador con esos materiales puestos', async ({ page }) => {
  await sinRed(page);
  await page.goto('/');
  const probador = page.locator('[data-probador]');
  await probador.scrollIntoViewIfNeeded();
  await probador.getByRole('radio', { name: 'Verde y roble' }).check({ force: true });
  const ficha = probador.locator('[data-ficha]:visible');
  await expect(ficha).toHaveCount(1);
  await expect(ficha).toContainText('Verde Boreal');
  await ficha.getByRole('link', { name: 'Diseñar con estos materiales' }).click();
  await page.waitForURL('**/disena-tu-mueble/**');
  await parte(page, 'Colores');
  await expect(page.locator('input[name="color"]:checked')).toHaveValue('verde-boreal');
  // La dirección queda limpia: el diseño va en el enlace, y al volver con "Atrás" manda lo que la persona dejó.
  expect(new URL(page.url()).search).toBe('');
  const texto = await enviarConsulta(page);
  expect(texto).toContain('Color de los aéreos: Roble Santana');
  expect(texto).toContain('Calacatta Soft');
  expect(texto).toContain('Barra tubular en Dorado cepillado');
});

test('un mueble de la portada abre el diseñador en ese mueble', async ({ page }) => {
  await sinRed(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Mueble de TV' }).click();
  await expect(page.getByRole('button', { name: 'Volver a elegir mueble' })).toContainText('Mueble de TV');
  await page.getByRole('button', { name: 'Volver a elegir mueble' }).click();
  await expect(page.locator('[data-mueble]')).toHaveCount(13);
});

test('un enlace con valores que no existen abre el diseñador igual', async ({ page }) => {
  await sinRed(page);
  await page.goto('/disena-tu-mueble/?mueble=cocina&colorCocina=rosado&muroACm=99999&utm_source=instagram');
  await parte(page, 'Medidas');
  await expect(page.locator('[data-medida="largo-a"] input[type="number"]')).toHaveValue('450');
  expect(new URL(page.url()).search).toBe('?utm_source=instagram');

  await page.goto('/contacto/');
  await page.goto('/disena-tu-mueble/#d=cualquier-cosa');
  await expect(page.locator('[data-mueble]').first()).toBeVisible();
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
