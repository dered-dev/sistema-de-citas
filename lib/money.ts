/** Formatea un precio en pesos mexicanos. null/undefined -> guion. */
export function fmtPrice(price: number | null | undefined): string {
  if (price == null) return "—";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(price);
}
