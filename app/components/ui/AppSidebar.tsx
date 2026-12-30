import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar"
import { Suspense } from "react"
import SidebarCompany from "./SidebarCompany"
import SideBarUser from "./SidebarUser"
import SidebarPages from "./SidebarPages"
import { SidebarPagesSkeleton, SidebarUserSkeleton } from "./Skeletons"

export default function AppSidebar() {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <Suspense fallback={<SidebarUserSkeleton/>}>
          <SidebarCompany/>
          <SideBarUser/>
        </Suspense>
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<SidebarPagesSkeleton/>}>
          <SidebarPages/>
        </Suspense>
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  )
}
