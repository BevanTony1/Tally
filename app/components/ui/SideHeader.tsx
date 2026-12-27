import { Suspense } from "react";
import HeaderCreateButton from "./HeaderCreateButton";
import NavBreadCrumbs from "./NavBreadCrumbs";
import PageSearch from "./PageSearch";
import { Skeleton } from "@/components/ui/skeleton";
import { isListPage } from "@/app/lib/page-routes";
import { getPageIdsWithFields, getPages, getPagesBySection } from "@/app/lib/dal";

async function CreateButton(){
    const [pages, idsWithFields] = await Promise.all([getPages(), getPageIdsWithFields()])
    // Without fields there is nothing to fill in
    const listRoutes = pages.filter((page) => isListPage(page) && idsWithFields.includes(page.id)).map((page) => page.route)
    return <HeaderCreateButton listRoutes={['/page', '/section', '/todo', '/user', ...listRoutes]}/>
}

async function BreadCrumbs(){
    const pages = await getPages()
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
                <Suspense fallback={<Skeleton className="h-7 w-9 sm:w-36"/>}>
                    <SearchPages/>
                </Suspense>
                <Suspense fallback={null}>
                    <CreateButton/>
                </Suspense>
            </div>
        </div>
    )
}
