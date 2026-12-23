import SidebarNav from "./SidebarNav"
import { getPagesByTitle } from "@/app/lib/dal"

export default async function SidebarPages(){
  const groups = await getPagesByTitle()
  return <SidebarNav groups={groups}/>
}
