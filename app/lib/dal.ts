import 'server-only'
import { cookies } from "next/headers"
import { cache } from 'react'
import { decrypt } from "./session"
import { redirect } from 'next/navigation'
import { userTable } from '@/db/schema'
import { db } from '@/db/index'
import { eq } from 'drizzle-orm'

export const verifySession = cache(async() => {
    const cookieStore = ((await cookies()).get('session')?.value)
    const session = await decrypt(cookieStore)

    if(!session?.user) redirect('/signin')

    
    
    return { isAuth: true, userId: session.user as number }
})

export const getUserData = cache(async() => {
    const { userId } = await verifySession()
    const [user] = await db.select({name: userTable.name, email:userTable.email}).from(userTable).where(eq(userTable.id, userId))
    return user ?? null
})