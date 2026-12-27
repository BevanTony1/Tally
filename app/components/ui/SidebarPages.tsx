import SidebarNav from "./SidebarNav"
import { getPagesBySection, getUserData } from "@/app/lib/dal"
import { canManagePages } from "@/app/lib/roles"

export default async function SidebarPages(){
  const [groups, user] = await Promise.all([getPagesBySection(), getUserData()])
  return <SidebarNav groups={groups} canEdit={canManagePages(user?.role)}/>
}
