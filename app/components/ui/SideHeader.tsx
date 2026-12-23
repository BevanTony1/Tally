import { Suspense } from "react";
import HeaderCreateButton from "./HeaderCreateButton";
import NavBreadCrumbs from "./NavBreadCrumbs";
import { Skeleton } from "@/components/ui/skeleton";
import { isBuiltInRoute } from "@/app/lib/page-routes";
import { getPages } from "@/app/lib/dal";

async function CreateButton(){
    const pages = await getPages()
    const listRoutes = pages.filter((page) => page.type === 'multiple' && !isBuiltInRoute(page.route)).map((page) => page.route)
    return <HeaderCreateButton listRoutes={['/page', ...listRoutes]}/>
}

async function BreadCrumbs(){
    const pages = await getPages()
    return <NavBreadCrumbs pages={pages.map(({ id, name, route }) => ({ id, name, route }))}/>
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
