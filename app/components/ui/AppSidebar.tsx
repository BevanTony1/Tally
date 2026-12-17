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
import AvatarSettings from "./AvatarSettings"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import SideBarUser from "./SidebarUser"

export default function AppSidebar() {

  const data = {
    navMain: [
      {
        title: 'Application',
        items: [
          {
            title: 'Dashboard',
            url: '/dashboard',
          },
          {
            title: 'Settings',
            url: '/settings',
          }
        ]
      }
    ]
  }

  return (
    <Sidebar>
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
                <SidebarMenuButton>{item.title}</SidebarMenuButton>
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