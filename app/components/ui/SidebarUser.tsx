import { getUserData } from "@/app/lib/dal"
import AvatarSettings from "./AvatarSettings"

export default async function SideBarUser(){
    const user = await getUserData()
    if(!user) return null
    return(
        <AvatarSettings user={user}/> 
    )
}