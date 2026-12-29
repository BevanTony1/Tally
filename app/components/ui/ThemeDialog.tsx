'use client'
import { RiComputerLine, RiMoonLine, RiSunLine } from '@remixicon/react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { themeNames, toTheme } from '@/app/lib/theme'
import { changeTheme, useTheme } from '@/hooks/use-theme'

const themes = {
    light: { label: 'Light', Icon: RiSunLine },
    dark: { label: 'Dark', Icon: RiMoonLine },
    system: { label: 'System', Icon: RiComputerLine }
}

type ThemeDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export default function ThemeDialog({ open, onOpenChange }: ThemeDialogProps){
    const theme = useTheme()

    return(
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Theme</DialogTitle>
                    <DialogDescription>Choose how the app looks in this browser.</DialogDescription>
                </DialogHeader>
                <RadioGroup value={theme} onValueChange={(value) => changeTheme(toTheme(value))} aria-label='Theme'>
                    {themeNames.map((name) => {
                        const { label, Icon } = themes[name]
                        return(
                            <Label key={name} className='cursor-pointer rounded-2xl border p-4 has-data-checked:border-primary has-data-checked:bg-muted/50'>
                                <Icon className='size-4'/>
                                <span className='flex-1'>{label}</span>
                                <RadioGroupItem value={name}/>
                            </Label>
                        )
                    })}
                </RadioGroup>
            </DialogContent>
        </Dialog>
    )
}
