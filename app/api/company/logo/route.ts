import type { NextRequest } from 'next/server'
import { getCompany } from '@/app/lib/company'
import { readSession, withSession } from '@/app/lib/dal'
import { readImage } from '@/app/lib/uploads'

// The logo, for everyone who is signed in. Only the current one, so this can't be used to read other files.
export async function GET(request: NextRequest){
    const headers = { 'Cache-Control': 'no-store' }
    const session = await readSession()
    if(!session?.user) return new Response(null, { status: 401, headers })
    const { logo } = await withSession(session, getCompany)
    const image = logo !== null && request.nextUrl.searchParams.get('name') === logo ? await readImage(logo) : null
    if(!image) return new Response(null, { status: 404, headers })

    // Each logo has a name of its own, so the browser never has to ask again
    return new Response(new Uint8Array(image), {
        headers: { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable' }
    })
}
