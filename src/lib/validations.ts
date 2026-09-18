import { z } from "zod";

export const subscribeSchema = z.object({
  name: z.string().min(2, "Mínimo de 2 caracteres."),
  email: z.email("Informe um e-mail válido."),
});

export type SubscribeInput = z.infer<typeof subscribeSchema>;
