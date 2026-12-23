import { RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type UndoResetButtonsProps = {
    canUndo: boolean
    canReset: boolean
    onUndo: () => void
    onReset: () => void
}

export default function UndoResetButtons({ canUndo, canReset, onUndo, onReset }: UndoResetButtonsProps){
    return(
        <>
            <Button variant='outline' onClick={onUndo} disabled={!canUndo}><Undo2/> Undo</Button>
            <Button variant='outline' onClick={onReset} disabled={!canReset}><RotateCcw/> Reset</Button>
        </>
    )
}
