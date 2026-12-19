import { z } from "zod";

export const eventSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100, "Title must be at most 100 characters"),
  description: z.string().trim().min(1, "Description is required").max(3000, "Description must be at most 3000 characters"),
  category: z.string().trim().min(1, "Category is required"),
  date: z.string().min(1, "Date and time are required"),
  venueName: z.string().trim().min(1, "Venue name is required"),
  venueAddress: z.string().trim().min(1, "Venue address is required"),
  image: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid image URL (http/https)"),
  capacity: z.coerce
    .number({ invalid_type_error: "Capacity must be a number" })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1"),
});
