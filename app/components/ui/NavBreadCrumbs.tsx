'use client'
import { Fragment } from "react";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import Link from "next/link";
import { isBuiltInRoute, isListPage, parseEntryRoute } from "@/app/lib/page-routes";

type NavBreadCrumbsProps = {
    pages: { id: number, name: string, route: string, type: string }[]
}

export default function NavBreadCrumbs({ pages }: NavBreadCrumbsProps){
    const segments = usePathname().split('/').filter(Boolean)
    const crumbs = segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join('/')}`
        // /page/2 is the settings screen of the page with id 2
        const page = pages.find((page) => page.route === href || `/page/${page.id}` === href)
        // Other numbers are document ids
        const label = page?.name ?? (/^\d+$/.test(segment) ? `#${segment}` : segment)
        // A route can have parts without a screen, like /work when only /work/tasks exists
        const listRoute = parseEntryRoute(href)?.listRoute
        const hasScreen = Boolean(page) || isBuiltInRoute(href) || pages.some((page) => page.route === listRoute && isListPage(page))
        return { href, label, hasScreen }
    })
    return(
        <Breadcrumb>
            <BreadcrumbList>
                {crumbs.map((crumb, index) => (
                    <Fragment key={crumb.href}>
                        {index > 0 && <BreadcrumbSeparator/>}
                        <BreadcrumbItem>
                            {crumb.hasScreen
                                ? <BreadcrumbLink render={<Link href={crumb.href}/>}><span className="font-bold">{crumb.label.toUpperCase()}</span></BreadcrumbLink>
                                : <span className="font-bold">{crumb.label.toUpperCase()}</span>}
                        </BreadcrumbItem>
                    </Fragment>
                ))}
            </BreadcrumbList>
        </Breadcrumb>
    )
}
