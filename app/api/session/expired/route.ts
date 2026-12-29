import { redirect } from 'next/navigation'
import { readSession } from '@/app/lib/dal'
import { deleteSession } from '@/app/lib/session'

// Signs out a user who was deleted or whose password changed. Screens can't remove cookies while rendering, so they redirect here.
export async function GET(){
    const session = await readSession()
    // Other sites can link here too, so a session that still works is kept
    if(session?.user) redirect('/dashboard')
    await deleteSession()
    redirect('/signin')
}
