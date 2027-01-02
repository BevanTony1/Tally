'use client'
import { useState, useTransition, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DeleteDialog from './DeleteDialog'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { deleteCategory, renameCategory } from '@/app/actions/expenses'
import { cleanCategoryName, maxCategoryName } from '@/app/lib/expense-options'
import { clearLists } from '@/hooks/use-list'

type Category = { id: number, name: string, expenseCount: number }

type ExpenseCategoriesProps = {
    categories: Category[]
    canRename: boolean
    canDelete: boolean
}

// New ones are added in the form of an expense
export default function ExpenseCategories({ categories, canRename, canDelete }: ExpenseCategoriesProps){
    return(
        <div className='flex flex-col gap-3'>
            <p className='text-sm text-muted-foreground'>What expenses are for. To add one, type its name in the form of an expense. Only a category without expenses can be deleted.</p>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Category</TableHead>
                            <TableHead className='text-right'>Expenses</TableHead>
                            <TableHead><span className='sr-only'>Actions</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {categories.map((category, index) => (
                            <TableRow key={category.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{category.name}</TableCell>
                                <TableCell className='text-right tabular-nums'>{category.expenseCount}</TableCell>
                                <TableCell>
                                    <div className='flex justify-end gap-2'>
                                        {canRename && <RenameCategory category={category}/>}
                                        {canDelete && (
                                            <DeleteDialog
                                              title='Delete this category?'
                                              description={<><span className='font-medium text-foreground'>{category.name}</span> will be deleted. This can&apos;t be undone.</>}
                                              disabled={category.expenseCount > 0}
                                              onDelete={() => deleteCategory(category.id)}
                                            />
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {categories.length === 0 && <TableEmptyRow colSpan={4}>No categories yet.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}

function RenameCategory({ category }: { category: Category }){
    const [isOpen, setIsOpen] = useState(false)
    const [name, setName] = useState(category.name)
    const [problem, setProblem] = useState('')
    const [isPending, startSaving] = useTransition()
    const inputId = `category-name-${category.id}`

    const handleOpenChange = (open: boolean) => {
        if(isPending) return
        setIsOpen(open)
        setName(category.name)
        setProblem('')
    }

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault()
        clearLists()
        startSaving(async () => {
            const message = await renameCategory(category.id, name)
            startSaving(() => {
                setProblem(message ?? '')
                if(!message) setIsOpen(false)
            })
        })
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' variant='outline' aria-label={`Rename ${category.name}`}/>}>Rename</DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>Rename this category</DialogTitle>
                        <DialogDescription>Every expense with this category gets the new name, also in Reports.</DialogDescription>
                    </DialogHeader>
                    <div className='grid gap-2'>
                        <Label htmlFor={inputId}>Name</Label>
                        <Input id={inputId} type='text' value={name} onChange={(event) => setName(event.target.value)} autoComplete='off' maxLength={maxCategoryName} readOnly={isPending} aria-required aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${inputId}-error` : undefined}/>
                        {problem && <p id={`${inputId}-error`} role='alert' className='text-red-500 text-sm'>{problem}</p>}
                    </div>
                    <DialogFooter>
                        <Button type='submit' disabled={isPending || cleanCategoryName(name) === category.name}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
