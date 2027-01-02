import { Suspense } from "react";
import HeaderCreateButton from "./HeaderCreateButton";
import HelpButton from "./HelpButton";
import NavBreadCrumbs from "./NavBreadCrumbs";
import PageSearch from "./PageSearch";
import { Skeleton } from "@/components/ui/skeleton";
import { hasActionSettings } from "@/app/lib/page-access";
import { isListPage } from "@/app/lib/page-routes";
import { getOpenPages, getPageIdsWithFields, getPagesBySection, isSuperAdmin } from "@/app/lib/dal";

async function CreateButton(){
    const [pages, idsWithFields, isAdmin] = await Promise.all([getOpenPages(), getPageIdsWithFields(), isSuperAdmin()])
    // Without fields there is nothing to fill in
    const listRoutes = pages.filter((page) => isListPage(page) && page.access.canCreate && idsWithFields.includes(page.id)).map((page) => page.route)
    // Some pages have no setting for creating, whoever can open them can do it
    const builtInRoutes = ['/page', '/todo', '/item', '/stock', '/location', '/transfer', '/count', '/supplier', '/purchase', '/receiving', '/bill', '/expense', '/customer', '/quotation', '/invoice', '/return', '/shift', '/payment-method'].filter((route) => pages.some((page) => page.route === route && (page.access.canCreate || !hasActionSettings(route))))
    return <HeaderCreateButton listRoutes={[...builtInRoutes, ...(isAdmin ? ['/user', '/role'] : []), ...listRoutes]}/>
}

async function BreadCrumbs(){
    const pages = await getOpenPages()
    return <NavBreadCrumbs pages={pages.map(({ id, name, route, type }) => ({ id, name, route, type }))}/>
}

async function SearchPages(){
    return <PageSearch groups={await getPagesBySection()}/>
}

export default function SiteHeader(){
    return(
        <div className="flex items-center w-full justify-between">
            <Suspense fallback={<Skeleton className="h-4 w-16"/>}>
                <BreadCrumbs/>
            </Suspense>
            <div className="flex items-center gap-2">
                <Suspense fallback={<Skeleton className="h-8 w-9 sm:w-36"/>}>
                    <SearchPages/>
                </Suspense>
                <Suspense fallback={<Skeleton className="size-8"/>}>
                    <HelpButton/>
                </Suspense>
                <Suspense fallback={null}>
                    <CreateButton/>
                </Suspense>
            </div>
        </div>
    )
}
