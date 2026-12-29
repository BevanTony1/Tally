'use server'
import * as z from 'zod'
import { db } from '@/db/index'
import { roleTable, userTable } from '@/db/schema'
import bcrypt from "bcrypt";
import { createSession, deleteSession } from '../lib/session';
import { redirect, RedirectType } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { emailSchema } from '../lib/new-user';
import { roleKeys } from '../lib/roles';

const SignUpSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    email: emailSchema.refine(
        async (email) => {
            const [existing] = await db.select({id: userTable.email}).from(userTable).where(eq(userTable.email, email)).limit(1);
            return !existing
        },
        { message: 'Email is already in use' }
    ),
    password: z.string(),
    confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
})

const SignInSchema = z.object({
    email: z.string().trim().toLowerCase(),
    password: z.string().min(1, 'Password is required')
})

export async function signup(prevState: unknown, formData: FormData){

    const rawData = Object.fromEntries(formData)
    const parsedData = await SignUpSchema.safeParseAsync(rawData)
    if(!parsedData.success){
        return {
            success: false,
            message: 'Please fix the errors in the form',
            errors: z.flattenError(parsedData.error).fieldErrors,
            inputs: {
                email: rawData.email as string,
                name: rawData.name as string,
                password: rawData.password as string
            }
        }
    }
    const { name, email, password } = parsedData.data;    

    const hash = bcrypt.hashSync(password, 10);

    const [role] = await db.select({ id: roleTable.id }).from(roleTable).where(eq(roleTable.key, roleKeys.signUp)).limit(1)
    const user = await db.insert(userTable).values({
        name: name,
        email: email,
        password: hash,
        // Always the same role, the first super admin comes from npm run create-super-admin
        roleId: role?.id
    }).returning({ userId: userTable.id, sessionVersion: userTable.sessionVersion })
    await createSession(user[0].userId, user[0].sessionVersion)
    redirect('/dashboard', RedirectType.replace)

    
}

export async function signin(prevState: unknown, formData: FormData){
    const rawData = Object.fromEntries(formData)
    const parsedData = SignInSchema.safeParse(rawData)
    if (!parsedData.success){
        return { error: z.flattenError(parsedData.error).fieldErrors}
    }

    const { email, password } = parsedData.data
    const [user] = await db.select().from(userTable).where(eq(userTable.email,email)).limit(1)
    const isValidPassword = await bcrypt.compare(password, user?.password ?? '')
    if(!isValidPassword || !user) return {message: 'Incorrect Email or Password'}
    await createSession(user.id, user.sessionVersion)
}

export async function signout(){
    await deleteSession()
    redirect('/signin')
}

