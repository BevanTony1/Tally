import 'server-only'
import { readSession, withSession } from './dal'
import type { Role } from './roles'

// Answers with a status instead of a redirect, because fetch would follow that to an HTML page
export async function listResponse<T>(load: () => Promise<T>, canOpen: (role: Role) => boolean = () => true){
    const headers = { 'Cache-Control': 'no-store' }
    const session = await readSession()
    if(!session?.user) return Response.json({ message: 'Signed out' }, { status: 401, headers })
    if(!canOpen(session.user.role)) return Response.json({ message: 'Not allowed' }, { status: 403, headers })
    return Response.json(await withSession(session, load), { headers })
}
