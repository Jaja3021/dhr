import { z } from "zod";

export const clockActionSchema = z.object({
  remarks: z.string().trim().max(280, "Keep remarks under 280 characters").optional(),
});
export type ClockActionInput = z.infer<typeof clockActionSchema>;

export const correctionSchema = z
  .object({
    attendanceId: z.string().uuid(),
    timeIn: z.string().min(1, "Time in is required"),
    timeOut: z.string().optional(),
    status: z.enum(["working", "completed", "incomplete"]),
    reason: z
      .string()
      .trim()
      .min(10, "Explain the correction in at least 10 characters"),
  })
  .refine(
    (v) => v.status !== "completed" || !!v.timeOut,
    { message: "Time out is required when status is Completed", path: ["timeOut"] },
  )
  .refine(
    (v) => !v.timeOut || new Date(v.timeOut) > new Date(v.timeIn),
    { message: "Time out must be after time in", path: ["timeOut"] },
  );
export type CorrectionInput = z.infer<typeof correctionSchema>;
