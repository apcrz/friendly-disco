"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { subscribeSchema, type SubscribeInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function SubscribeForm() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubscribeInput>({
    resolver: zodResolver(subscribeSchema),
    defaultValues: { name: "", email: "" },
  });

  async function onSubmit(values: SubscribeInput) {
    // Troque por uma chamada real (route handler ou server action).
    await new Promise((resolve) => setTimeout(resolve, 700));
    toast.success("Inscrição confirmada", {
      description: `Mandaremos novidades para ${values.email}.`,
    });
    reset();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="name">Nome</FieldLabel>
          <Input id="name" placeholder="Allan" {...register("name")} />
          {errors.name ? <FieldError errors={[errors.name]} /> : null}
        </Field>

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="allan@exemplo.com"
            {...register("email")}
          />
          {errors.email ? <FieldError errors={[errors.email]} /> : null}
        </Field>

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Quero receber
        </Button>
      </FieldGroup>
    </form>
  );
}
