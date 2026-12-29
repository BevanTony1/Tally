import SidebarNav from "./SidebarNav"
import { getPageAccess, getPagesBySection } from "@/app/lib/dal"

export default async function SidebarPages(){
  const [groups, managesPages] = await Promise.all([getPagesBySection(), getPageAccess('/page')])
  return <SidebarNav groups={groups} canEdit={managesPages !== null}/>
}
