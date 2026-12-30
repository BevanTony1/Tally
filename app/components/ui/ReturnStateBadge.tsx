import { Badge } from '@/components/ui/badge'
import { returnStates, type ReturnState } from '@/app/lib/return-options'

export default function ReturnStateBadge({ state }: { state: ReturnState }){
    const shown = returnStates[state]
    return shown && <Badge variant={shown.variant}>{shown.label}</Badge>
}
