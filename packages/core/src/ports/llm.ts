import type { ZodType, ZodTypeDef } from 'zod';

export interface JsonCompletionRequest<T> {
  system: string;
  user: string;
  /**
   * The response is parsed and validated against this before it is returned.
   * The `any` input parameter makes `T` bind to the schema's *output* type, so
   * callers get the shape with zod defaults already applied.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: ZodType<T, ZodTypeDef, any>;
  temperature?: number;
}

/**
 * Every LLM call in the system goes through this port and must produce
 * *validated structured data*. There is intentionally no free-text method:
 * the LLM describes the video, it never performs the edit.
 */
export interface LlmProvider {
  readonly name: string;
  completeJson<T>(request: JsonCompletionRequest<T>): Promise<T>;
}
