'use client'
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup } from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import {Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { useState, useTransition } from "react"
import { signout } from "@/app/actions/auth"
import Link from "next/link"
import ThemeDialog from "./ThemeDialog"
import { forgetLists } from "@/hooks/use-list"
type AvatarSettingsProps = {
    user:{
        name: string,
        email: string
    }
}

export default function AvatarSettings({user}: AvatarSettingsProps){

    const { isMobile } = useSidebar()
    const [themeOpen, setThemeOpen] = useState(false)
    const [isPending, startTransition] = useTransition()
    const handleSignOut = () => {
        startTransition(async () => {
            try {
                await signout()
            } finally {
                // Signing out redirects by throwing
                forgetLists()
            }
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
                            <DropdownMenuContent side={isMobile ? "bottom" : "right"}>
                                <DropdownMenuGroup>
                                    <DropdownMenuItem render={<Link href="/profile"/>}>Profile</DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setThemeOpen(true)}>Theme</DropdownMenuItem>
                                    <DropdownMenuItem disabled={isPending} onClick={() => {handleSignOut()}}>{!isPending ? 'Signout' : 'Signing Out...'}</DropdownMenuItem>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarMenuItem>
            </SidebarMenu>
            <ThemeDialog open={themeOpen} onOpenChange={setThemeOpen}/>
        </>
    )
}