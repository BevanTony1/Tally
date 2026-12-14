import 'server-only'
import { cookies } from "next/headers"
import { decrypt } from "./session"
import { redirect } from 'next/navigation'

export const verifySession = async() => {
    const cookieStore = ((await cookies()).get('session')?.value)
    const session = await decrypt(cookieStore)

    if(!session?.user) redirect('/signin')
    
    return { isAuth: true, userId: session.user as number }
}

export const getUserData = async() => {
    
}