import { z } from "zod";

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["employee", "admin"]),
  password: z.string().min(8, "Use at least 8 characters"),
});
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().trim().min(2, "Full name is required"),
  employeeCode: z.string().trim().max(50).optional(),
  role: z.enum(["employee", "admin"]),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const setAccountStatusSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["active", "disabled"]),
});
export type SetAccountStatusInput = z.infer<typeof setAccountStatusSchema>;
