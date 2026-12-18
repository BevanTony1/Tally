import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import AppSidebar from '@/app/components/ui/AppSidebar'
import { Separator } from "@/components/ui/separator";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
        <SidebarProvider>
          <AppSidebar/>
          <SidebarInset>
            <header className="flex h-12 items-center px-2">
              <SidebarTrigger/>

            </header>
            <Separator/>
              {children}
          </SidebarInset>
        </SidebarProvider>
  );
}