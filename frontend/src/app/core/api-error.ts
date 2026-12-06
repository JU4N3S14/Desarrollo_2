import { HttpErrorResponse } from '@angular/common/http';

/** Extrae un mensaje legible de un error de la API de NestJS. */
export function apiErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }
    const message: unknown = (error.error as { message?: unknown } | null)?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'Ocurrió un error inesperado.';
}
