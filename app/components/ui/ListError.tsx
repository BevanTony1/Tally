import { Button } from '@/components/ui/button'

type ListErrorProps = {
    isLoading: boolean
    onRetry: () => void
}

export default function ListError({ isLoading, onRetry }: ListErrorProps){
    return(
        <div role='alert' className='flex flex-wrap items-center gap-3'>
            <p className='text-sm text-red-500'>Could not load this page.</p>
            <Button size='sm' variant='outline' onClick={onRetry} disabled={isLoading}>{isLoading ? 'Loading...' : 'Retry'}</Button>
        </div>
    )
}
