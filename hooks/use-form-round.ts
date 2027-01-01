import { useState } from 'react'

// For a form that sends a key, so it isn't saved twice. Keeps the key and what was typed while the page refreshes, also when
// someone else saved something. Starts over once its own key was used. Put round in the key of the form.
// Not the key itself, because without JavaScript React only gives an answer to a form with the same key as before.
export function useFormRound(newKey: string, latestKey: string | undefined){
    const [form, setForm] = useState({ key: newKey, round: 0 })
    if(form.key === latestKey && form.key !== newKey) setForm({ key: newKey, round: form.round + 1 })
    return form
}
