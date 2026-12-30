import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import AppSidebar from '@/app/components/ui/AppSidebar'
import CurrencyProvider from '@/app/components/ui/CurrencyProvider'
import { getCompany } from '@/app/lib/company'
import { Separator } from "@/components/ui/separator";
import NavBreadCrumbs from "../components/ui/NavBreadCrumbs";
import CreateNewButton from "../components/ui/CreateNewButton";
import SiteHeader from "../components/ui/SideHeader";
import ToastMessage from "../components/ui/ToastMessage";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { getToast } from "@/app/lib/toast";

async function ActionToast(){
  return <ToastMessage message={await getToast()}/>
}

const getCurrency = async () => (await getCompany()).currency

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
      <CurrencyProvider currency={getCurrency()}>
        <SidebarProvider>
          <AppSidebar/>
          {/* Lets a wide table scroll by itself, instead of the whole page */}
          <SidebarInset className="min-w-0">
            <header className="flex h-12 items-center px-2">
              <SidebarTrigger/>
              <SiteHeader/>
            </header>
            <Separator/>
              <div className="p-4 lg:p-6">
              {children}
              </div>
          </SidebarInset>
          <Toaster/>
          <Suspense fallback={null}>
            <ActionToast/>
          </Suspense>
        </SidebarProvider>
      </CurrencyProvider>
  );
}