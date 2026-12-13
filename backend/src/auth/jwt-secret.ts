/** Clave solo para desarrollo y pruebas; en producción JWT_SECRET es obligatoria. */
export const DEV_JWT_SECRET = 'hotel-bahia-solo-desarrollo';

export function jwtSecret(
  secret: string | undefined,
  nodeEnv: string | undefined,
): string {
  if (secret) return secret;
  if (nodeEnv === 'production') {
    throw new Error('Falta la variable JWT_SECRET');
  }
  return DEV_JWT_SECRET;
}
