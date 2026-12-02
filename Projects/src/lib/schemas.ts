import { z } from "zod";
import { Category, ItemCondition, ListingVisibility } from "@/types/borrowbox";

export const CATEGORIES: Category[] = [
  "Calculators",
  "Textbooks",
  "Lab Gear",
  "Study Tech",
  "Engineering",
  "Sports & Rec",
];

export const CONDITIONS: ItemCondition[] = [
  "Brand New",
  "Like New",
  "Good Condition",
  "Fair",
];

export const VISIBILITIES: ListingVisibility[] = ["campus", "zone_only"];

export const lendListingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(80, "Title cannot exceed 80 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the item and condition (min 10 characters)")
    .max(800, "Description cannot exceed 800 characters"),
  category: z.enum([
    "Calculators",
    "Textbooks",
    "Lab Gear",
    "Study Tech",
    "Engineering",
    "Sports & Rec",
  ]),
  condition: z.enum(["Brand New", "Like New", "Good Condition", "Fair"]),
  availabilityStatus: z.enum(["available", "unavailable"]),
  maxDurationDays: z
    .number()
    .int()
    .min(1, "Minimum borrow window is 1 day")
    .max(120, "Maximum borrow window is 120 days"),
  depositAmount: z
    .number()
    .min(0, "Deposit cannot be negative")
    .max(25000, "Deposit amount seems unusually high"),
  pickupSpot: z.string().trim().min(3, "Select a campus pickup location"),
  visibility: z.enum(["campus", "zone_only"]),
});

export type LendListingFormValues = z.infer<typeof lendListingSchema>;

export const borrowRequestSchema = z
  .object({
    startDate: z.string().min(1, "Select a start date"),
    endDate: z.string().min(1, "Select an end date"),
    pickupSpot: z.string().min(2, "Select a pickup location"),
    message: z.string().trim().max(400, "Message cannot exceed 400 characters"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type BorrowRequestFormValues = z.infer<typeof borrowRequestSchema>;

export const wantedPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Item title must be at least 3 characters")
    .max(80, "Title cannot exceed 80 characters"),
  courseCode: z
    .string()
    .trim()
    .min(2, "Add a course or context tag")
    .max(30, "Course tag is too long"),
  category: z.enum([
    "Calculators",
    "Textbooks",
    "Lab Gear",
    "Study Tech",
    "Engineering",
    "Sports & Rec",
  ]),
  description: z
    .string()
    .trim()
    .min(10, "Describe what you need and why (min 10 characters)")
    .max(500, "Description cannot exceed 500 characters"),
  neededBy: z.string().trim().min(2, "Specify when you need it"),
  durationNote: z.string().trim().min(2, "Specify expected loan duration"),
  pickupHub: z.string().trim().min(2, "Select a campus pickup hub"),
  isUrgent: z.boolean(),
  urgencyTag: z.string().trim().max(24).optional(),
});

export type WantedPostFormValues = z.infer<typeof wantedPostSchema>;

export const profileEditSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  department: z.string().trim().min(2, "Department is required").max(80),
  yearOfStudy: z.string().trim().min(2, "Year of study is required").max(40),
  campusZone: z.string().trim().min(2, "Campus zone is required").max(60),
  bio: z.string().trim().max(260, "Bio cannot exceed 260 characters"),
});

export type ProfileEditFormValues = z.infer<typeof profileEditSchema>;

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name (min 2 characters)")
      .max(60, "Name cannot exceed 60 characters"),
    email: z
      .string()
      .trim()
      .email("Enter a valid college email address"),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .max(64, "Password cannot exceed 64 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    collegeId: z.string().min(1, "Select your college"),
    acceptTerms: z
      .boolean()
      .refine((v) => v === true, {
        message: "Please accept the demo campus guidelines to continue",
      }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter your college email address"),
  password: z.string().min(1, "Enter your password"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
