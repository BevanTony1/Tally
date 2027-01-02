'use client'
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import DatePicker from './DatePicker'
import ItemPicker from './ItemPicker'
import type { FilterChanges } from './ReportScreen'
import type { ReportOptionsData } from '@/app/lib/list-data'
import { hasSeveralLocations } from '@/app/lib/location-options'
import { getPeriodDays, periodNames, periods, reports, type ReportFilters } from '@/app/lib/report-options'
import { cn } from '@/lib/utils'

type Choice = { value: string, label: string }

// On a phone the short fields are next to each other, and wide ones get a line of their own
function Field({ id, label, isWide = false, children }: { id: string, label: string, isWide?: boolean, children: ReactNode }){
    return(
        <div className={cn('grid min-w-0 content-start gap-2', isWide && 'max-sm:col-span-2')}>
            <Label id={`${id}-label`} htmlFor={id}>{label}</Label>
            {children}
        </div>
    )
}

function ChoiceField({ id, label, choices, value, onChange }: { id: string, label: string, choices: Choice[], value: string, onChange: (value: string) => void }){
    return(
        <Field id={id} label={label}>
            <Select items={choices} value={value} onValueChange={(next) => next !== null && onChange(next)}>
                <SelectTrigger id={id} className='w-full min-w-0'>
                    <SelectValue/>
                </SelectTrigger>
                <SelectContent>
                    {choices.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}
                </SelectContent>
            </Select>
        </Field>
    )
}

const periodChoices = periodNames.map((name) => ({ value: name, label: periods[name].label }))

// A category can have any name, so a prefix keeps them apart from the choice for all of them
const allValue = 'all'
const categoryPrefix = 'is:'

type ReportFilterFieldsProps = {
    filters: ReportFilters
    options: ReportOptionsData
    today: string
    onChange: (changes: FilterChanges) => void
}

export default function ReportFilterFields({ filters, options, today, onChange }: ReportFilterFieldsProps){
    const groups = reports[filters.report].groups
    const isAboutItems = filters.report !== 'expenses'
    const categories = isAboutItems ? options.categories : options.expenseCategories ?? []
    // Every expense has a category
    const categoryChoices = [{ value: allValue, label: 'All' }, ...(isAboutItems ? [{ value: categoryPrefix, label: 'No category' }] : []), ...categories.map((name) => ({ value: categoryPrefix + name, label: name }))]
    const locationChoices = [{ value: allValue, label: 'All' }, ...options.locations.map((location) => ({ value: String(location.id), label: location.name }))]

    const changePeriod = (period: string) => {
        // A custom period starts from the days that were on screen
        const { from, to } = period === 'custom' ? getPeriodDays(filters, today) : { from: '', to: '' }
        onChange({ period, from: from || null, to: to || null })
    }

    return(
        <div className='grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5'>
            {filters.report === 'value' ? (
                <Field id='report-date' label='At the end of' isWide>
                    <DatePicker id='report-date' name='date' labelId='report-date-label' value={filters.date || today} onChange={(date) => onChange({ date: date === today ? null : date || null })}/>
                </Field>
            ) : (
                <ChoiceField id='report-period' label='Period' choices={periodChoices} value={filters.period} onChange={changePeriod}/>
            )}
            {filters.report !== 'value' && filters.period === 'custom' && (
                <>
                    <Field id='report-from' label='From' isWide>
                        <DatePicker id='report-from' name='from' labelId='report-from-label' value={filters.from} onChange={(from) => onChange({ from: from || null })}/>
                    </Field>
                    <Field id='report-to' label='To' isWide>
                        <DatePicker id='report-to' name='to' labelId='report-to-label' value={filters.to} onChange={(to) => onChange({ to: to || null })}/>
                    </Field>
                </>
            )}
            {isAboutItems && (
                <Field id='report-item' label='Item' isWide>
                    <ItemPicker id='report-item' items={options.items} value={filters.itemId === null ? '' : String(filters.itemId)} onChange={(item) => onChange({ item: item || null })}/>
                </Field>
            )}
            <ChoiceField
              id='report-category'
              label='Category'
              choices={categoryChoices}
              value={filters.category === null ? allValue : categoryPrefix + filters.category}
              onChange={(value) => onChange({ category: value === allValue ? null : value.slice(categoryPrefix.length) })}
            />
            {isAboutItems && hasSeveralLocations(options.locations) && (
                <ChoiceField
                  id='report-location'
                  label='Location'
                  choices={locationChoices}
                  value={filters.locationId === null ? allValue : String(filters.locationId)}
                  onChange={(value) => onChange({ location: value === allValue ? null : value })}
                />
            )}
            {groups && (
                <ChoiceField
                  id='report-group'
                  label='Group by'
                  choices={Object.entries(groups).map(([value, { label }]) => ({ value, label }))}
                  value={filters.group}
                  onChange={(group) => onChange({ group })}
                />
            )}
        </div>
    )
}
