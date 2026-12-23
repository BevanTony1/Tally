import { Suspense } from "react";
import HeaderCreateButton from "./HeaderCreateButton";
import NavBreadCrumbs from "./NavBreadCrumbs";
import { Skeleton } from "@/components/ui/skeleton";
import { isListPage } from "@/app/lib/page-routes";
import { getPages } from "@/app/lib/dal";

async function CreateButton(){
    const pages = await getPages()
    const listRoutes = pages.filter(isListPage).map((page) => page.route)
    return <HeaderCreateButton listRoutes={['/page', ...listRoutes]}/>
}

async function BreadCrumbs(){
    const pages = await getPages()
    return <NavBreadCrumbs pages={pages.map(({ id, name, route, type }) => ({ id, name, route, type }))}/>
}

export default function SiteHeader(){
    return(
        <div className="flex items-center w-full justify-between">
            <Suspense fallback={<Skeleton className="h-4 w-16"/>}>
                <BreadCrumbs/>
            </Suspense>
            <Suspense fallback={null}>
                <CreateButton/>
            </Suspense>
        </div>
    )
}
