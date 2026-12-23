import { RiResetLeftLine, RiArrowGoBackLine } from '@remixicon/react'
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
            <Button variant='outline' onClick={onUndo} disabled={!canUndo}><RiArrowGoBackLine/> Undo</Button>
            <Button variant='outline' onClick={onReset} disabled={!canReset}><RiResetLeftLine/> Reset</Button>
        </>
    )
}
