/**
 * Deja puesto en el panel lo que venga en la dirección (?mueble=cocina&colorCocina=verde-boreal…), por ejemplo
 * desde una combinación de la portada. Solo marca opciones que existen: lo demás se ignora.
 * Se llama antes de enlazar el panel, que después lee lo que está marcado.
 */
const CAMPOS = [
  ...['mueble', 'puertas', 'espesor', 'forma'],
  ...['anchoCm', 'altoCm', 'fondoCm', 'cajones', 'muroACm', 'muroBCm'],
  ...['colorCloset', 'colorClosetCuerpo', 'colorCocina', 'colorCocinaAereos', 'colorCocinaCuerpo'],
  ...['lineaCubierta', 'disenoCubierta', 'modeloTirador', 'acabadoTirador'],
];

export function precargar(raiz: HTMLElement, direccion: URL): boolean {
  let hubo = false;
  for (const nombre of CAMPOS) {
    const valor = direccion.searchParams.get(nombre);
    if (valor === null) continue;
    direccion.searchParams.delete(nombre);
    hubo = true;
    poner(raiz, nombre, valor);
  }
  return hubo;
}

function poner(raiz: HTMLElement, nombre: string, valor: string) {
  const medida = raiz.querySelector<HTMLInputElement>(
    `[data-medida="${nombre}"] input[type="number"], [data-contador="${nombre}"] input`,
  );
  if (medida) {
    if (Number.isFinite(Number(valor))) medida.value = String(Number(valor));
    return;
  }
  const lista = raiz.querySelector<HTMLSelectElement>(`select[name="${nombre}"]`);
  if (lista) {
    if ([...lista.options].some((o) => o.value === valor)) lista.value = valor;
    return;
  }
  // El mismo diseño de cubierta puede estar en varias líneas: vale el de la línea elegida.
  const linea = raiz.querySelector<HTMLSelectElement>('select[name="lineaCubierta"]')?.value;
  const radio = [...raiz.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${nombre}"]`)].find(
    (r) => r.value === valor && (nombre !== 'disenoCubierta' || r.closest<HTMLElement>('[data-linea]')?.dataset.linea === linea),
  );
  if (!radio) return;
  radio.checked = true;
  const familia = radio.closest<HTMLElement>('[data-familia]')?.dataset.familia;
  if (familia) poner(raiz, `${nombre}Familia`, familia);
  const otro = raiz.querySelector<HTMLInputElement>(`input[type="checkbox"][name="${nombre}Otro"]`);
  if (otro) otro.checked = true;
}
