/** Normaliza un texto a slug: minúsculas, sin acentos, solo a-z0-9 y guiones. */
export function slugify(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
