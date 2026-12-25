/** Alta: pantalla nítida, texturas grandes y sombras que se afinan al quedar quieto. Liviana: lo justo para girar fluido. */
export type Nivel = 'alta' | 'liviana';

export type Equipo = {
  nucleos: number | undefined;
  memoria: number | undefined;
  ahorroDatos: boolean;
  /** Safari informa menos núcleos de los que hay, así que en Apple ese dato no sirve. */
  apple: boolean;
};

export function nivelInicial({ nucleos, memoria, ahorroDatos, apple }: Equipo): Nivel {
  if (ahorroDatos) return 'liviana';
  if (memoria !== undefined && memoria <= 4) return 'liviana';
  if (!apple && nucleos !== undefined && nucleos <= 4) return 'liviana';
  return 'alta';
}

export function leerEquipo(): Equipo {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    nucleos: n.hardwareConcurrency,
    memoria: n.deviceMemory,
    ahorroDatos: n.connection?.saveData === true,
    apple: /iPhone|iPad|Macintosh/.test(n.userAgent),
  };
}

const SEGUNDOS = 3;
const MINIMO_POR_SEGUNDO = 30;
/** Un tirón suelto (abrir otra pestaña, cargar una textura) no puede pesar más que esto. */
const TOPE_CUADRO = 0.1;

/** Mira los primeros 3 segundos de giro: si va a menos de 30 cuadros por segundo, avisa una vez para bajar la calidad. */
export class MedidorDeGiro {
  private tiempo = 0;
  private cuadros = 0;
  private listo = false;

  cuadro(dt: number): boolean {
    if (this.listo) return false;
    this.tiempo += Math.min(dt, TOPE_CUADRO);
    this.cuadros += 1;
    if (this.tiempo < SEGUNDOS) return false;
    this.listo = true;
    return this.cuadros / this.tiempo < MINIMO_POR_SEGUNDO;
  }
}
