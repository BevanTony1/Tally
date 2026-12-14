import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import { decrypt } from "./app/lib/session";

// 1. Specify protected and public routes
const protectedRoutes = ['/dashboard']
const publicRoutes = ['/signin', '/signup']

export default async function proxy(req: NextRequest){
    // 2. Check if the current route is protected or public
    const path = req.nextUrl.pathname
    const isProtectedPath = protectedRoutes.includes(path)
    const isPublicPath = publicRoutes.includes(path)
    // 3. Decrypt the session from the cookie
    const cookieStore = (await cookies()).get('session')?.value
    const session = await decrypt(cookieStore)
    // 4. Redirect to /login if the user is not authenticated
    if(isProtectedPath && !session?.user){
        return NextResponse.redirect(new URL('/signin', req.nextUrl))
    }
    // 5. Redirect to /dashboard if the user is authenticated
    if(
        isPublicPath &&
        session?.user &&
        !req.nextUrl.pathname.startsWith('/dashboard')
    ) {
        return NextResponse.redirect(new URL('/dashboard', req.nextUrl))
    }

    return NextResponse.next()
}

// Routes Proxy should not run on
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\.png$).*)'],
}