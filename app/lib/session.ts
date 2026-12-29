import { SignJWT, jwtVerify } from 'jose'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

const encodedKey = new TextEncoder().encode(process.env.SESSION_SECRET)

export async function encrypt(user:number, version:number){
    // Sign the secret with JWT using jose lib
    const jwt = await new SignJWT({user, version})
        .setProtectedHeader({ alg: 'HS256'})
        .setExpirationTime('7d')
        .setIssuedAt()
        .sign(encodedKey)
    return jwt
}

export async function decrypt(signature: string | undefined = ''){
    try {
        const { payload } = await jwtVerify(signature, encodedKey)
        return payload
    } catch(error) {
        return null // token is expired
    }
}

// Signs the user in on this browser. The version is the sessionVersion of the user.
export async function setSession(user:number, version:number){
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000
    // encryption for JWT token
    const session = await encrypt(user, version)
    const cookieStore = await cookies()
    cookieStore.set('session', session, {
        httpOnly: true,
        secure: true,
        expires: expiresAt,
        sameSite: 'lax',
        path: '/'
    })
}

export async function createSession(user:number, version:number){
    await setSession(user, version)
    redirect('/dashboard')
}

export async function updateSession(){
    const session = (await cookies()).get('session')?.value
    const payload = await decrypt(session)

    if(!session || !payload) {
        return null
    }
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const cookieStore = await cookies()
    cookieStore.set('session', session, {
        httpOnly: true,
        secure: true,
        expires: expires,
        sameSite: 'lax',
        path: '/',
    })
}

export async function deleteSession(){
    const cookieStore = await cookies()
    cookieStore.delete('session')
}