'use client'
import { usePathname } from "next/navigation";
import path from 'path'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList } from "@/components/ui/breadcrumb";
import Link from "next/link";

export default function NavBreadCrumbs(){
    const pathname = usePathname()
    const basePath = path.basename(pathname)
    return(
        <Breadcrumb>
            <BreadcrumbList>
                <BreadcrumbItem>
                    <BreadcrumbLink render={<Link href={pathname}/>}><span className="font-bold">{basePath.toUpperCase()}</span></BreadcrumbLink>
                </BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
    )
}