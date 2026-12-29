import { DrizzleQueryError } from 'drizzle-orm'

const hasCode = (error: unknown, code: string) => error instanceof DrizzleQueryError && (error.cause as { code?: string } | undefined)?.code === code

export const isUniqueViolation = (error: unknown) => hasCode(error, '23505')

// Something this refers to doesn't exist, or something that is deleted is still referred to
export const isForeignKeyViolation = (error: unknown) => hasCode(error, '23503')
