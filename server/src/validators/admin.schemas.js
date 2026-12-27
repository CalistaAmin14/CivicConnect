import { z } from 'zod';
import { ISSUE_CATEGORIES } from '../constants.js';

const objectId = (message) => z.string({ error: message }).regex(/^[a-f0-9]{24}$/i, message);

// An optional text field from a form: "" counts as "not given".
const optionalText = (schema) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

// GET /api/admin/issues?list=triage|overdue&page=1
export const adminIssuesQuery = z.object({
  list: z.enum(['triage', 'overdue']).default('triage'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

// PATCH /api/issues/:id/department
export const assignSchema = z.object({
  departmentId: objectId('Choose a department'),
  category: optionalText(z.enum(ISSUE_CATEGORIES, 'Choose a type')),
  comment: z.string().trim().max(1000, 'Keep it under 1000 characters').default(''),
});

const departmentName = z
  .string({ error: 'Give the department a name' })
  .trim()
  .min(3, 'Use at least 3 characters for the name')
  .max(80, 'Keep the name under 80 characters');

const departmentEmail = optionalText(z.string().trim().toLowerCase().email('Enter a valid email address'));

// The categories a department handles: each one once. "Other" always goes to admin review.
const categories = z
  .array(z.enum(ISSUE_CATEGORIES, 'Unknown type of problem'))
  .refine((list) => !list.includes('other'), 'Other problems always go to the review queue, so no department can take them')
  .transform((list) => [...new Set(list)]);

// POST /api/departments
export const createDepartmentSchema = z.object({
  name: departmentName,
  // Short and permanent: officers are created with it (npm run officer:create -- --department ROADS)
  code: z
    .string({ error: 'Give the department a short code' })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9_]{1,19}$/, 'Use 2 to 20 letters, digits or _, starting with a letter, e.g. PARKS'),
  email: departmentEmail,
  categories: categories.default([]),
});

// PATCH /api/departments/:id  (the code can't change)
export const updateDepartmentSchema = z
  .object({
    name: departmentName.optional(),
    // "" removes the email
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email address')
      .optional(),
    categories: categories.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), 'Nothing to change');

// POST /api/admin/officers
export const createOfficerSchema = z.object({
  name: z
    .string({ error: 'Enter their name' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  email: z.string({ error: 'Enter their email' }).trim().toLowerCase().email('Enter a valid email address'),
  departmentId: objectId('Choose a department'),
});

// PATCH /api/admin/officers/:id: move them to another department, or switch access off/on
export const updateOfficerSchema = z
  .object({
    departmentId: objectId('Choose a department').optional(),
    active: z.boolean().optional(),
  })
  .refine((d) => d.departmentId !== undefined || d.active !== undefined, 'Nothing to change');
