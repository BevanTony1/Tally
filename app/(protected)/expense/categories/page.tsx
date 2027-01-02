import { Suspense } from 'react'
import ExpenseCategories from '@/app/components/ui/ExpenseCategories'
import { ListSkeleton } from '@/app/components/ui/Skeletons'
import { getManagedCategories } from '@/app/lib/dal'
import { canDeleteCategories, canRenameCategories } from '@/app/lib/expense-options'

async function CategoriesContent(){
    const { categories, access } = await getManagedCategories()
    return <ExpenseCategories categories={categories} canRename={canRenameCategories(access)} canDelete={canDeleteCategories(access)}/>
}

export default function Categories(){
    return(
        <Suspense fallback={<ListSkeleton label='Loading categories' columns={['Category', 'Expenses', '']}/>}>
            <CategoriesContent/>
        </Suspense>
    )
}
