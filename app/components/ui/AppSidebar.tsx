import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarGroupLabel,
  SidebarMenuButton
} from "@/components/ui/sidebar"
import Link from "next/link"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import SideBarUser from "./SidebarUser"
import { ComputerIcon  }  from '@/components/icons/lucide-computer'
import { SettingsIcon } from "@/components/icons/lucide-settings"

export default function AppSidebar() {

  const data = {
    navMain: [
      {
        title: 'Application',
        items: [
          {
            title: 'Dashboard',
            url: '/dashboard',
            icon: ComputerIcon
          },
          {
            title: 'Settings',
            url: '/settings',
            icon: SettingsIcon
          }
        ]
      }
    ]
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <Suspense fallback={<Skeleton/>}>
          <SideBarUser/>
        </Suspense>
      </SidebarHeader>
      <SidebarContent>
        {data.navMain.map((item, key) => (
          <SidebarGroup key={key}>
            <SidebarGroupLabel>{item.title}</SidebarGroupLabel>
            <SidebarMenu>
              {item.items.map((item, key) => (
              <SidebarMenuItem key={key}>
                <Link href={item.url}>
                <SidebarMenuButton>
                {item.icon && <item.icon />} <span>{item.title}</span>
                </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
        <SidebarGroup />
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  )
}