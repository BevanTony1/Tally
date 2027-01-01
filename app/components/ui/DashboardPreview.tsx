import { Card } from '@/components/ui/card'
import DashboardSection from './DashboardSection'
import { sectionKey, type SectionSource } from '@/app/lib/dashboard-figures'
import { getSectionAreas, gridClass, type SectionPlace } from '@/app/lib/dashboard-grid'

type DashboardPreviewProps = {
    columns: number
    sections: (SectionSource & { title: string } & SectionPlace)[]
    choices: (SectionSource & { canOpen: boolean, page: { id: number, name: string, route: string } })[]
}

// Shows the dashboard as it will be once it is saved
export default function DashboardPreview({ columns, sections, choices }: DashboardPreviewProps){
    if(sections.length === 0){
        return <Card className='p-8 text-center text-muted-foreground'>There is nothing on the dashboard yet.</Card>
    }

    // Like on the dashboard, nobody sees a section of a page they can't open
    const shown = sections.flatMap((section) => {
        const choice = choices.find((choice) => sectionKey(choice) === sectionKey(section))
        return choice?.canOpen ? [{ section, page: choice.page }] : []
    })
    const areas = getSectionAreas(shown.map(({ section }) => section), columns)

    return(
        // Links don't open here, because that would leave the unsaved changes behind
        <div className='@container' onClickCapture={(event) => event.preventDefault()}>
            <div className={gridClass(columns)}>
                {shown.map(({ section, page }, index) => <DashboardSection key={sectionKey(section)} section={section} page={page} area={areas[index]}/>)}
            </div>
        </div>
    )
}
