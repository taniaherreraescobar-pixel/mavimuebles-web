import { Vector3 } from 'three';

/**
 * Dónde mirar y desde qué distancia para que unos puntos queden centrados y tan grandes como se pueda, mirándolos
 * desde `direccion`. Una caja que los contenga a todos sobra: en una cocina con isla, la esquina alta de adelante
 * está vacía y achicaría el mueble. `margen` es la parte de la pantalla que puede ocupar: 1 llega al borde.
 */
export function encuadrar(puntos: Vector3[], direccion: Vector3, fovGrados: number, aspecto: number, margen: number, margenAlto = margen): { centro: Vector3; distancia: number } {
  const d = direccion.clone().normalize();
  const derecha = new Vector3(0, 1, 0).cross(d).normalize();
  const arriba = d.clone().cross(derecha);
  const tanV = Math.tan((fovGrados * Math.PI) / 360);
  const ejes = [
    { eje: derecha, tan: tanV * aspecto * margen },
    { eje: arriba, tan: tanV * margenAlto },
  ];
  // Cada borde de la pantalla es un plano: el punto que más sale por lado y lado fija el centro y la distancia de ese eje.
  const justo = (eje: Vector3, tan: number) => {
    let [a, b] = [-Infinity, -Infinity];
    for (const p of puntos) {
      const [u, w] = [p.dot(eje), p.dot(d)];
      a = Math.max(a, u + w * tan);
      b = Math.max(b, -u + w * tan);
    }
    return { centro: (a - b) / 2, distancia: (a + b) / 2 / tan };
  };
  const lejos = Math.max(...ejes.map(({ eje, tan }) => justo(eje, tan).distancia));
  // Al eje que le sobra espacio se le busca el margen con el que queda justo a esa misma distancia: así también se centra.
  const centros = ejes.map(({ eje, tan }) => {
    let [chico, grande] = [tan / 1000, tan];
    for (let i = 0; i < 40; i++) {
      const t = (chico + grande) / 2;
      if (justo(eje, t).distancia > lejos) chico = t;
      else grande = t;
    }
    return justo(eje, grande).centro;
  });
  // La distancia se cuenta desde el medio de los puntos, para que girar la vista gire alrededor del mueble.
  const fondos = puntos.map((p) => p.dot(d));
  const medio = (Math.min(...fondos) + Math.max(...fondos)) / 2;
  const centro = derecha.multiplyScalar(centros[0]).addScaledVector(arriba, centros[1]).addScaledVector(d, medio);
  return { centro, distancia: lejos - medio };
}
