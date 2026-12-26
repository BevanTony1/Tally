import * as z from 'zod'

// Emails are saved in lowercase, so they match however they are typed
export const emailSchema = z.string().trim().toLowerCase().max(255, 'Email is too long').pipe(z.email('Email is not valid'))

// What an account needs, for the new user form and scripts/create-super-admin.ts
export const newUserSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    email: emailSchema,
    // bcrypt ignores everything after 72 bytes
    password: z.string().min(8, 'Password needs at least 8 characters')
        .refine((password) => new TextEncoder().encode(password).length <= 72, 'Password is too long')
})
