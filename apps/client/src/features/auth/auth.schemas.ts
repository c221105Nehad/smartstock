import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email(
    "Enter a valid email address"
  ),

  password: z.string().min(
    1,
    "Password is required"
  ),
});

export const registerSchema = z.object({
  businessName: z.string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(150),

  fullName: z.string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120),

  email: z.string()
    .trim()
    .email("Enter a valid email address"),

  password: z.string()
    .min(12, "Password must be at least 12 characters")
    .max(128, "Password is too long"),
});

export type LoginFormValues = z.infer<
  typeof loginSchema
>;

export type RegisterFormValues = z.infer<
  typeof registerSchema
>;