import { SidebarGroup, SidebarMenu, SidebarMenuItem } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import FormCard from "./FormCard"
import TableCard from "./TableCard"
import { TableIndexHead } from "./TableIndex"

// Placeholders shown while data loads. Each one matches the size of the content it stands in for.

export function SidebarUserSkeleton(){
  return (
    <div role="status" aria-label="Loading user" className="flex h-14 items-center gap-2 px-3 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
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
          <div className="flex h-8 items-center px-3 group-data-[collapsible=icon]:hidden">
            <Skeleton className="h-3 w-20"/>
          </div>
          <SidebarMenu>
            {widths.map((width) => (
              <SidebarMenuItem key={width} className="flex h-9 items-center gap-2 px-3">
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
        <Skeleton className="h-9 w-full max-w-md"/>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12"/>
          <Skeleton className="h-9 w-48"/>
        </div>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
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
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className="h-4 w-32"/></TableCell>
                <TableCell><Skeleton className="h-9 w-36"/></TableCell>
                <TableCell><Skeleton className="size-8"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

export function UserListSkeleton(){
  return (
    <div role="status" aria-label="Loading users" className="flex flex-col gap-3">
      <Skeleton className="h-9 w-full max-w-md"/>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-48">Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-40"/></TableCell>
                <TableCell><Skeleton className="h-9 w-44"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

export function ItemListSkeleton(){
  return (
    <div role="status" aria-label="Loading items" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Skeleton className="h-9 w-full max-w-md"/>
        <Skeleton className="h-9 w-44"/>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              <TableHead>Name</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead>Added by</TableHead>
              <TableHead className="w-12"/>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-16"/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className="h-4 w-12"/></TableCell>
                <TableCell><Skeleton className="ml-auto h-4 w-14"/></TableCell>
                <TableCell><Skeleton className="h-5 w-16 rounded-4xl"/></TableCell>
                <TableCell><Skeleton className="ml-auto h-4 w-8"/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className="size-8"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

export function StockListSkeleton(){
  return (
    <div role="status" aria-label="Loading stock entries" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Skeleton className="h-9 w-full max-w-md"/>
        <Skeleton className="h-9 w-44"/>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              <TableHead>Date</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Added by</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-16"/></TableCell>
                <TableCell><Skeleton className="h-5 w-16 rounded-4xl"/></TableCell>
                <TableCell><Skeleton className="ml-auto h-4 w-8"/></TableCell>
                <TableCell><Skeleton className="h-4 w-12"/></TableCell>
                <TableCell><Skeleton className="h-4 w-32"/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

// For lists with a search above plain text columns
export function ListSkeleton({ label, columns }: { label: string, columns: string[] }){
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      <Skeleton className="h-9 w-full max-w-md"/>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              {columns.map((column) => <TableHead key={column}>{column}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                {columns.map((column) => <TableCell key={column}><Skeleton className={`h-4 ${width}`}/></TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

export function RoleListSkeleton(){
  return (
    <div role="status" aria-label="Loading roles" className="flex flex-col gap-3">
      <Skeleton className="h-9 w-full max-w-md"/>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              <TableHead>Name</TableHead>
              <TableHead className="w-32">Pages</TableHead>
              <TableHead className="w-24">Users</TableHead>
              <TableHead className="w-12"/>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-16"/></TableCell>
                <TableCell><Skeleton className="h-4 w-8"/></TableCell>
                <TableCell><Skeleton className="size-8"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  )
}

export function TodoListSkeleton(){
  return (
    <div role="status" aria-label="Loading todos" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Skeleton className="h-9 w-full max-w-md"/>
        <Skeleton className="h-9 w-48"/>
        <Skeleton className="h-9 w-66"/>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableIndexHead/>
              <TableHead>Subject</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-28">Due</TableHead>
              <TableHead className="w-24">Priority</TableHead>
              <TableHead className="w-60">Status</TableHead>
              <TableHead className="w-12"/>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableRows.slice(0, 3).map((width) => (
              <TableRow key={width}>
                <TableCell><Skeleton className="h-4 w-4"/></TableCell>
                <TableCell><Skeleton className={`h-4 ${width}`}/></TableCell>
                <TableCell><Skeleton className="h-4 w-40"/></TableCell>
                <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                <TableCell><Skeleton className="h-4 w-14"/></TableCell>
                <TableCell><Skeleton className="h-8 w-34 rounded-4xl"/></TableCell>
                <TableCell><Skeleton className="size-8"/></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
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
        {isUpdate && <Skeleton className="h-9 w-19"/>}
        {isUpdate && <Skeleton className="h-9 w-20"/>}
        <Skeleton className="h-9 w-16"/>
      </div>
    </div>
  )
}

export function PageFormSkeleton(){
  return (
    <div role="status" aria-label="Loading form">
      <FormCard>
        <FormHeaderSkeleton/>
        <Skeleton className="h-9 w-28"/>
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
          {['w-20', 'w-12', 'w-12', 'w-8'].map((width, field) => (
            <div key={field} className="grid gap-2">
              <Skeleton className={`h-3.5 ${width}`}/>
              <Skeleton className="h-9 w-full"/>
            </div>
          ))}
        </div>
      </FormCard>
    </div>
  )
}

export function FormSkeleton({ fields, isUpdate }: { fields: number, isUpdate?: boolean }){
  return (
    <div role="status" aria-label="Loading form">
      <FormCard>
        <FormHeaderSkeleton isUpdate={isUpdate}/>
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
          {Array.from({ length: fields }, (_, field) => (
            <div key={field} className="grid gap-2">
              <Skeleton className="h-3.5 w-20"/>
              <Skeleton className="h-9 w-full"/>
            </div>
          ))}
        </div>
      </FormCard>
    </div>
  )
}

// A form for the account, and one for its password
export function AccountSkeleton({ passwordFields }: { passwordFields: number }){
  return (
    <div className="flex flex-col gap-6">
      <FormSkeleton fields={2} isUpdate/>
      <FormSkeleton fields={passwordFields}/>
    </div>
  )
}

export function ImportSkeleton(){
  return (
    <div role="status" aria-label="Loading import">
      <FormCard>
        <FormHeaderSkeleton/>
        <div className="grid max-w-prose gap-2">
          <Skeleton className="h-4 w-full"/>
          <Skeleton className="h-4 w-2/3"/>
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-32"/>
          <Skeleton className="h-9 w-44"/>
        </div>
      </FormCard>
    </div>
  )
}

export function PageSettingsSkeleton(){
  return (
    <div role="status" aria-label="Loading settings">
      <FormCard>
        <FormHeaderSkeleton isUpdate/>
        <div className="grid gap-2">
          <Skeleton className="mb-2 h-3.5 w-8"/>
          <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
            <Skeleton className="h-17 w-full"/>
            <Skeleton className="h-17 w-full"/>
          </div>
        </div>
      </FormCard>
    </div>
  )
}

export function DashboardSectionSkeleton(){
  return (
    <div role="status" aria-label="Loading section" className="grid gap-3 px-(--card-spacing)">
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
        <Skeleton className="h-48 w-full rounded-2xl"/>
        <Skeleton className="h-48 w-full rounded-2xl"/>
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
            <Skeleton className="h-9 w-full"/>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PosSkeleton(){
  return (
    <div role="status" aria-label="Loading items" className="@container">
      <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <Skeleton className="h-9 w-full"/>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
            {[1, 2, 3, 4, 5, 6].map((tile) => <Skeleton key={tile} className="h-28 rounded-2xl"/>)}
          </div>
        </div>
        <Skeleton className="h-96 rounded-2xl"/>
      </div>
    </div>
  )
}

export function ReportTableSkeleton(){
  return (
    <div role="status" aria-label="Loading report" className="flex flex-col gap-4">
      <Skeleton className="h-12 w-48"/>
      <Skeleton className="h-48 w-full rounded-2xl"/>
    </div>
  )
}

export function ReportSkeleton(){
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-9 w-full max-w-md"/>
      <Skeleton className="h-14 w-full"/>
      <ReportTableSkeleton/>
    </div>
  )
}

export function HelpSkeleton(){
  return (
    <div role="status" aria-label="Loading the Knowledge base" className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="grid gap-4">
        <Skeleton className="h-9 w-full"/>
        {['w-24', 'w-32', 'w-20', 'w-28', 'w-36', 'w-24'].map((width, index) => <Skeleton key={index} className={`h-5 ${width}`}/>)}
      </div>
      <div className="max-lg:hidden">
        <FormCard>
          <Skeleton className="h-5 w-40"/>
          <Skeleton className="h-4 w-full max-w-lg"/>
          <Skeleton className="h-40 w-full"/>
        </FormCard>
      </div>
    </div>
  )
}
