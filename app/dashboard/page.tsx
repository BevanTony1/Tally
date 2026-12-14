import { Suspense } from "react"
import { signout } from "../actions/auth"
import { verifySession } from '@/app/lib/dal'
import { db } from '@/db/index'
import { userTable } from "@/db/schema"
import { eq } from "drizzle-orm"

async function DashboardContent(){

    const session = await verifySession()

    const [user] = await db.select({name: userTable.name, email: userTable.email}).from(userTable).where(eq(userTable.id, session.userId)).limit(1)
    return (
        <div>
            <div>Dashboard</div>
                <div>
                    Hello! {user.name}
                </div>
                <form action={signout}>
                    <button>Signout</button>
                </form>    
        </div>
    )
}


export default async function Dashboard(){


    return(
        <>
            <div>
                <Suspense fallback={<div>Loading...</div>}>
                <DashboardContent/>
                </Suspense>
            </div>
        </>
    )
}