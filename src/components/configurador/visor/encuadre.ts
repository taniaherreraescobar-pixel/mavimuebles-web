import { Vector3 } from 'three';

/**
 * Distancia justa para que una caja (centrada en el objetivo) quepa completa en la pantalla mirándola
 * desde `direccion`. `margen` es la parte de la pantalla que puede ocupar: 1 llega al borde.
 */
export function distanciaPara(tamano: Vector3, direccion: Vector3, fovGrados: number, aspecto: number, margen: number): number {
  const d = direccion.clone().normalize();
  const derecha = new Vector3(0, 1, 0).cross(d).normalize();
  const arriba = d.clone().cross(derecha);
  const tanV = Math.tan((fovGrados * Math.PI) / 360) * margen;
  const tanH = tanV * aspecto;
  let distancia = 0;
  for (const x of [-0.5, 0.5]) {
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        const c = new Vector3(x * tamano.x, y * tamano.y, z * tamano.z);
        distancia = Math.max(distancia, c.dot(d) + Math.max(Math.abs(c.dot(derecha)) / tanH, Math.abs(c.dot(arriba)) / tanV));
      }
    }
  }
  return distancia;
}
