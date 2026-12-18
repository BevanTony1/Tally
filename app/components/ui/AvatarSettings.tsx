'use client'
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel } from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarTrigger } from "@/components/ui/sidebar"
import {Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { useTransition } from "react"
import { signout } from "@/app/actions/auth"
type AvatarSettingsProps = {
    user:{
        name: string,
        email: string
    }
}

export default function AvatarSettings({user}: AvatarSettingsProps){

    const [isPending, startTransition] = useTransition()
    const handleSignOut = () => {
        startTransition(async () => {
            await signout()
        })
    }
    
    return(
        <>
            <SidebarMenu>
                <SidebarMenuItem>
                    <DropdownMenu>
                        <DropdownMenuTrigger render={<SidebarMenuButton size={'lg'}/>}>
                            <Avatar>
                                <AvatarImage></AvatarImage>
                                <AvatarFallback>{user.name[0]}</AvatarFallback>
                            </Avatar>
                            <div className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-medium">Welcome {user.name}</span>
                                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                            </div>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="right">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>
                                        <DropdownMenuItem disabled={isPending} onClick={() => {handleSignOut()}}>{!isPending ? 'Signout' : 'Signing Out...'}</DropdownMenuItem>
                                    </DropdownMenuLabel>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarMenuItem>
            </SidebarMenu>
        </>
    )
}