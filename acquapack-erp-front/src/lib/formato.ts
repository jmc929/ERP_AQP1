/**
 * Agrupa los dígitos de un entero en miles con punto (formato colombiano): "1234567" -> "1.234.567".
 * Trabaja sobre texto para no perder precisión ni ceros mientras el usuario escribe.
 */
export function agruparMiles(digitos: string): string {
  const grupos: string[] = [];
  for (let fin = digitos.length; fin > 0; fin -= 3) {
    grupos.unshift(digitos.slice(Math.max(0, fin - 3), fin));
  }
  return grupos.join(".");
}
