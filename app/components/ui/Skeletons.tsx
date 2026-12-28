import { SidebarGroup, SidebarMenu, SidebarMenuItem } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

// Placeholders shown while data loads. Each one matches the size of the content it stands in for.

export function SidebarUserSkeleton(){
  return (
    <div role="status" aria-label="Loading user" className="flex h-12 items-center gap-2 p-2 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
      <Skeleton className="size-8 shrink-0 rounded-full"/>
      <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
        <Skeleton className="h-3.5 w-28"/>
        <Skeleton className="h-3 w-36"/>
      </div>
    </div>
  )
}

const sidebarGroups = [['w-24', 'w-16', 'w-20'], ['w-20', 'w-28']]

export function SidebarPagesSkeleton(){
  return (
    <div role="status" aria-label="Loading pages">
      {sidebarGroups.map((widths, group) => (
        <SidebarGroup key={group}>
          <div className="flex h-8 items-center px-2 group-data-[collapsible=icon]:hidden">
            <Skeleton className="h-3 w-20"/>
          </div>
          <SidebarMenu>
            {widths.map((width) => (
              <SidebarMenuItem key={width} className="flex h-8 items-center gap-2 px-2">
                <Skeleton className="size-4 shrink-0"/>
                <Skeleton className={`h-4 ${width} group-data-[collapsible=icon]:hidden`}/>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </div>
  )
}

const tableRows = ['w-24', 'w-16', 'w-20', 'w-28', 'w-20']

export function PageListSkeleton(){
  return (
    <div role="status" aria-label="Loading pages" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Skeleton className="h-8 w-full max-w-md"/>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12"/>
          <Skeleton className="h-8 w-48"/>
        </div>
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Route</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="w-40">Icon</TableHead>
              <TableHead className="w-12"/>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.map((width, row) => (
              <TableRow key={row}>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className="h-4 w-32"/></TableCell>
                <TableCell><Skeleton className="h-8 w-36"/></TableCell>
                <TableCell><Skeleton className="size-7"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function SectionListSkeleton(){
  return (
    <div role="status" aria-label="Loading sections" className="flex flex-col gap-3">
      <Skeleton className="h-8 w-full max-w-md"/>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Pages</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-40"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function UserListSkeleton(){
  return (
    <div role="status" aria-label="Loading users" className="flex flex-col gap-3">
      <Skeleton className="h-8 w-full max-w-md"/>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-40">Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-40"/></TableCell>
                <TableCell><Skeleton className="h-8 w-36"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function TodoListSkeleton(){
  return (
    <div role="status" aria-label="Loading todos" className="flex flex-col gap-3">
      <Skeleton className="h-8 w-full max-w-md"/>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"/>
              <TableHead>Subject</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-12"/>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="size-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-40"/></TableCell>
                <TableCell><Skeleton className="h-4 w-12"/></TableCell>
                <TableCell><Skeleton className="size-7"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

// Forms that update something also have a description, undo and reset
function FormHeaderSkeleton({ isUpdate = false }: { isUpdate?: boolean }){
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid gap-1">
        <div className="flex h-6 items-center"><Skeleton className="h-4 w-36"/></div>
        {isUpdate && <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-20"/></div>}
      </div>
      <div className="flex gap-2">
        {isUpdate && <Skeleton className="h-8 w-19"/>}
        {isUpdate && <Skeleton className="h-8 w-20"/>}
        <Skeleton className="h-8 w-16"/>
      </div>
    </div>
  )
}

export function PageFormSkeleton(){
  return (
    <div role="status" aria-label="Loading form" className="flex flex-col gap-6">
      <FormHeaderSkeleton/>
      <Skeleton className="h-8 w-28"/>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
        {['w-20', 'w-12', 'w-12', 'w-8'].map((width, field) => (
          <div key={field} className="grid gap-2">
            <Skeleton className={`h-3.5 ${width}`}/>
            <Skeleton className="h-8 w-full"/>
          </div>
        ))}
      </div>
    </div>
  )
}

export function FormSkeleton({ fields, isUpdate }: { fields: number, isUpdate?: boolean }){
  return (
    <div role="status" aria-label="Loading form" className="flex flex-col gap-6">
      <FormHeaderSkeleton isUpdate={isUpdate}/>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
        {Array.from({ length: fields }, (_, field) => (
          <div key={field} className="grid gap-2">
            <Skeleton className="h-3.5 w-20"/>
            <Skeleton className="h-8 w-full"/>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PageSettingsSkeleton(){
  return (
    <div role="status" aria-label="Loading settings" className="flex flex-col gap-6">
      <FormHeaderSkeleton isUpdate/>
      <div className="grid gap-2">
        <Skeleton className="mb-2 h-3.5 w-8"/>
        <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
          <Skeleton className="h-17 w-full"/>
          <Skeleton className="h-17 w-full"/>
        </div>
      </div>
    </div>
  )
}

export function DashboardSectionSkeleton(){
  return (
    <div role="status" aria-label="Loading section" className="grid gap-3 px-4">
      {['w-32', 'w-24', 'w-40'].map((width) => <Skeleton key={width} className={`h-4 ${width}`}/>)}
    </div>
  )
}

export function DashboardSkeleton(){
  return (
    <div role="status" aria-label="Loading dashboard" className="flex flex-col gap-6">
      <div className="grid gap-1">
        <div className="flex h-6 items-center"><Skeleton className="h-4 w-20"/></div>
        <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-32"/></div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-xl"/>
        <Skeleton className="h-48 w-full rounded-xl"/>
      </div>
    </div>
  )
}

export function PageViewSkeleton(){
  return (
    <div role="status" aria-label="Loading page" className="flex flex-col gap-6">
      <Skeleton className="h-5 w-32"/>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3">
        {['w-20', 'w-12', 'w-16', 'w-24'].map((width) => (
          <div key={width} className="grid gap-2">
            <Skeleton className={`h-3.5 ${width}`}/>
            <Skeleton className="h-8 w-full"/>
          </div>
        ))}
      </div>
    </div>
  )
}
