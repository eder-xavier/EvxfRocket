/** Gera um identificador curto e único (suficiente para uso local). */
export function uid(prefix = 'c') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rnd}`;
}
