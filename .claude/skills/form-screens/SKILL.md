---
name: form-screens
description: How create and edit forms behave in this app - when Save is enabled, and how changes, undo and reset are tracked. Use whenever adding or changing a form that creates or edits something saved.
---

# Form screens

## Save only works when something changed

By default, a form that edits something saved keeps its Save button disabled until a value differs from the saved version. Going back to the saved values, by undo, reset or typing, disables it again.

- Hold the values in `useFormHistory` (`hooks/use-form-history.ts`) and use its `isChanged`. Don't write another comparison.
- Disable the button while saving or deleting too.
- A form that creates something keeps Submit enabled, so the required fields can show what is missing. A single form page that was never saved counts as creating.

```tsx
// Only edits something saved
<Button type='submit' disabled={isPending || !isChanged}>

// Creates and edits, where todo is undefined when creating
<Button type='submit' disabled={isPending || (Boolean(todo) && !isChanged)}>
```

`isChanged` compares with the saved values the form started with. When the form stays on screen after saving, give it a `key` or pass `version` to `useFormHistory`, so it starts over from the new saved values. Otherwise Save stays enabled.

## Around the Save button

- Put the buttons in `FormHeader`, and pass it `isUpdated` for the "Updated" badge.
- Show `UndoResetButtons` and the badge only when editing something saved, not when creating.

`app/components/ui/TodoForm.tsx` is an example of a form that both creates and edits.
