/** Los correos se comparan y se guardan sin espacios y en minúscula. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}
