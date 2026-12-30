import Link from 'next/link'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { getCompany } from '@/app/lib/company'
import { logoUrl } from '@/app/lib/company-options'

// The business this is for. Nothing until Company Settings was filled in.
export default async function SidebarCompany(){
    const { name, logo } = await getCompany()
    if(!name) return null
    return(
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton size='lg' render={<Link href='/dashboard'/>} title={name}>
                    <Avatar key={logo} className='rounded-lg after:rounded-lg'>
                        {logo && <AvatarImage src={logoUrl(logo)} alt='' className='rounded-lg object-contain'/>}
                        <AvatarFallback className='rounded-lg'>{[...name][0].toUpperCase()}</AvatarFallback>
                    </Avatar>
                    {/* Two lines at most, the rest is in the title */}
                    <div className='line-clamp-2 min-w-0 flex-1 leading-tight font-medium wrap-anywhere'>{name}</div>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}
