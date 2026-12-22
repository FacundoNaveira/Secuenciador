import { z } from 'zod';

export const clientEnvSchema = z.object({
  VITE_APP_TITLE: z
    .string()
    .trim()
    .min(1)
    .default('Club Fortín Barracas — Simulador 3D & Secuenciador'),
  VITE_ENABLE_BLOOM: z
    .enum(['true', 'false'])
    .default('true')
    .transform((val) => val === 'true'),
});

export interface ClientEnv {
  readonly VITE_APP_TITLE: string;
  readonly VITE_ENABLE_BLOOM: boolean;
}

/**
 * Parses and validates client-side Vite environment variables.
 * Throws a descriptive error if any variable has an invalid value.
 */
export function parseClientEnv(rawEnv: Record<string, unknown>): ClientEnv {
  const result = clientEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid client environment variables: ${issues}`);
  }
  return result.data;
}

export const env: ClientEnv = parseClientEnv(
  import.meta.env as Record<string, unknown>
);
