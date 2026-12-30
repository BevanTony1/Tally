import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import type { LocationOption, StockByLocation } from '@/app/lib/location-options'

type ItemStockProps = {
    locations: LocationOption[]
    stock: StockByLocation
    onHand: string
}

// Where the stock of an item is
export default function ItemStock({ locations, stock, onHand }: ItemStockProps){
    return(
        <div className='grid gap-3'>
            <h2 className='text-sm font-medium'>Stock per location</h2>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Location</TableHead>
                        <TableHead className='text-right'>On hand</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {locations.map((location, index) => (
                        <TableRow key={location.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{location.name}</TableCell>
                            <TableCell className='text-right tabular-nums'>{stock[location.id] ?? '0'}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    <TableRow>
                        <TableCell colSpan={2}>Total</TableCell>
                        <TableCell className='text-right tabular-nums'>{onHand}</TableCell>
                    </TableRow>
                </TableFooter>
            </Table>
        </div>
    )
}
