import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import AppSidebar from '@/app/components/ui/AppSidebar'
import { Separator } from "@/components/ui/separator";
import NavBreadCrumbs from "../components/ui/NavBreadCrumbs";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
        <SidebarProvider>
          <AppSidebar/>
          <SidebarInset>
            <header className="flex h-12 items-center px-2">
              <SidebarTrigger/>
              <NavBreadCrumbs/>
            </header>
            <Separator/>
              <div className="p-2">
              {children}
              </div>
          </SidebarInset>
        </SidebarProvider>
  );
}