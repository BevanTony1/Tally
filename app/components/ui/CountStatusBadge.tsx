import { Badge } from '@/components/ui/badge'

export const countStatus = (isFinished: boolean) => isFinished ? 'Finished' : 'Open'

export default function CountStatusBadge({ isFinished }: { isFinished: boolean }){
    return <Badge variant={isFinished ? 'secondary' : 'default'}>{countStatus(isFinished)}</Badge>
}
