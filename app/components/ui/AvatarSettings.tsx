'use client'
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel } from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarTrigger } from "@/components/ui/sidebar"
import {Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"

type AvatarSettingsProps = {
    user:{
        name: string,
        email: string
    }
}

export default function AvatarSettings({user}: AvatarSettingsProps){
    return(
        <>
            <SidebarMenu>
                <SidebarMenuItem>
                    <DropdownMenu>
                        <DropdownMenuTrigger render={<SidebarMenuButton/>}>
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
                                        <DropdownMenuItem >Logout</DropdownMenuItem>
                                    </DropdownMenuLabel>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarMenuItem>
            </SidebarMenu>
        </>
    )
}