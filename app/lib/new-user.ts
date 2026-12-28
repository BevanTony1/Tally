import * as z from 'zod'

// Emails are saved in lowercase, so they match however they are typed
export const emailSchema = z.string().trim().toLowerCase().max(255, 'Email is too long').pipe(z.email('Email is not valid'))

export const nameSchema = z.string().trim().min(1, 'Name is required').max(255, 'Name is too long')

// bcrypt ignores everything after 72 bytes
export const passwordSchema = z.string().min(8, 'Password needs at least 8 characters')
    .refine((password) => new TextEncoder().encode(password).length <= 72, 'Password is too long')

// What an account needs, for the new user form and scripts/create-super-admin.ts
export const newUserSchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema
})

// A new password for an existing account, typed twice
export const newPasswordSchema = z.object({
    password: passwordSchema,
    confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
    // Also when the password is too short, so both show at once
    when: () => true
})

// Without what was typed, so passwords aren't sent back
export type PasswordFormState = {
    message?: string
    errors?: { currentPassword?: string[], password?: string[], confirmPassword?: string[] }
} | null
