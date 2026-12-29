import 'server-only'
import { getPageAccess, readSession, withSession } from './dal'

// Answers with a status instead of a redirect, because fetch would follow that to an HTML page.
// Pass route when the list belongs to a page that not everyone can open.
export async function listResponse<T>(load: () => Promise<T>, route?: string){
    const headers = { 'Cache-Control': 'no-store' }
    const session = await readSession()
    if(!session?.user) return Response.json({ message: 'Signed out' }, { status: 401, headers })
    return withSession(session, async () => {
        if(route && !await getPageAccess(route)) return Response.json({ message: 'Not allowed' }, { status: 403, headers })
        return Response.json(await load(), { headers })
    })
}
