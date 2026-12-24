import { readFile } from "node:fs/promises";
import { z } from "zod";

export const serviceSchema = z.object({
	name: z.string().min(1),
	url: z.string().url(),
	kind: z.enum(["api", "inference", "specialist"]),
	description: z.string().optional(),
});
export type Service = z.infer<typeof serviceSchema>;

export const registrySchema = z.object({
	services: z.array(serviceSchema).min(1),
});
export type Registry = z.infer<typeof registrySchema>;

export async function readRegistry(path: string): Promise<Registry> {
	const text = await readFile(path, "utf8");
	return registrySchema.parse(JSON.parse(text));
}
