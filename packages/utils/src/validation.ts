import { z } from "zod";

export const mediaItemSchema = z.object({
  data: z.union([z.string(), z.instanceof(Uint8Array)]),
  mimeType: z.string().min(1),
  altText: z.string().max(1000).optional(),
  filename: z.string().optional(),
});

export const createPostInputSchema = z.object({
  platforms: z.array(z.string().min(1)).min(1),
  text: z.string().optional(),
  media: z.array(mediaItemSchema).optional(),
  link: z
    .object({
      url: z.string().url(),
      title: z.string().optional(),
      description: z.string().optional(),
      imageUrl: z.string().url().optional(),
    })
    .optional(),
  overrides: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().min(1).max(256).optional(),
  correlationId: z.string().min(1).max(128).optional(),
  timeoutMs: z.number().int().positive().max(300_000).optional(),
});

export function assertValid<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid ${label}: ${issues}`);
  }
  return result.data;
}
