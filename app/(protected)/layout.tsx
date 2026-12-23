import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import AppSidebar from '@/app/components/ui/AppSidebar'
import { Separator } from "@/components/ui/separator";
import NavBreadCrumbs from "../components/ui/NavBreadCrumbs";
import CreateNewButton from "../components/ui/CreateNewButton";
import SiteHeader from "../components/ui/SideHeader";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
        <SidebarProvider>
          <AppSidebar/>
          <SidebarInset>
            <header className="flex h-12 items-center px-2">
              <SidebarTrigger/>
              <SiteHeader/>
            </header>
            <Separator/>
              <div className="p-4 lg:p-6">
              {children}
              </div>
          </SidebarInset>
        </SidebarProvider>
  );
}