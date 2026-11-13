// "1 lección", "3 lecciones".
export function cantidad(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}
