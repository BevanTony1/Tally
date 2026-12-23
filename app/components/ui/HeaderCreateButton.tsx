'use client'
import { usePathname } from "next/navigation";
import CreateNewButton from "./CreateNewButton";

type HeaderCreateButtonProps = {
    // Routes of the list views that have a create form at <route>/new
    listRoutes: string[]
}

export default function HeaderCreateButton({ listRoutes }: HeaderCreateButtonProps){
    const pathname = usePathname()
    if(!listRoutes.includes(pathname)) return null
    return <CreateNewButton href={`${pathname}/new`}/>
}
