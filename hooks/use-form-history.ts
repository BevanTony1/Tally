import { useState } from 'react'

// Typing in one input counts as one step until there is a pause this long
const typingPause = 1000

type FormHistory<T> = {
    saved: T
    value: T
    past: T[]
    // The input typed in last, and when
    typing: { input: string, time: number } | null
}

type FormHistoryOptions<T> = {
    // What Reset goes back to
    saved: T
    // What to start with, if that isn't the saved value
    initial?: T
    // Starts over from the saved value when this changes
    version?: string | number
}

// Holds the values of a form, with undo and reset. Reset can be undone too.
export function useFormHistory<T extends object>({ saved, initial = saved, version }: FormHistoryOptions<T>){
    const [history, setHistory] = useState<FormHistory<T>>({ saved, value: initial, past: [], typing: null })

    const [handledVersion, setHandledVersion] = useState(version)
    if(version !== handledVersion){
        setHandledVersion(version)
        setHistory({ saved, value: saved, past: [], typing: null })
    }

    // Pass typingIn, a name for the input, when the change comes from typing
    const change = (changes: Partial<T>, typingIn?: string) => {
        const time = Date.now()
        setHistory(({ saved, value, past, typing }) => {
            const isSameStep = typingIn !== undefined && typing?.input === typingIn && time - typing.time < typingPause
            return {
                saved,
                value: { ...value, ...changes },
                past: isSameStep ? past : [...past, value],
                typing: typingIn === undefined ? null : { input: typingIn, time }
            }
        })
    }

    const undo = () => {
        setHistory((current) => {
            const previous = current.past.at(-1)
            return previous ? { ...current, value: previous, past: current.past.slice(0, -1), typing: null } : current
        })
    }

    const reset = () => {
        setHistory(({ saved, value, past }) => ({ saved, value: saved, past: [...past, value], typing: null }))
    }

    return {
        value: history.value,
        // What undo would go back to
        previous: history.past.at(-1),
        isChanged: JSON.stringify(history.value) !== JSON.stringify(history.saved),
        change,
        undo,
        reset
    }
}
