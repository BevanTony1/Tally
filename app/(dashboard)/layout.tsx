import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import AppSidebar from '@/app/components/ui/AppSidebar'

export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  
  return (
    <>
        <SidebarProvider>
          <AppSidebar/>
            <main className="flex-1">
              <SidebarTrigger/>
              {children}
            </main>
        </SidebarProvider>
    </>
  );
}