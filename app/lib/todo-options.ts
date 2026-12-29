// The keys are what gets saved in todos.status, todos.priority and users.todo_order, so don't rename keys that are in use

// A closed status needs no more work, so its todos go last and are never overdue.
// Overdue is not a status, it follows from the due date.
export const todoStatuses = {
    todo: { label: 'To do', isClosed: false },
    in_progress: { label: 'In progress', isClosed: false },
    on_hold: { label: 'On hold', isClosed: false },
    done: { label: 'Done', isClosed: true },
    cancelled: { label: 'Cancelled', isClosed: true }
}

export type TodoStatus = keyof typeof todoStatuses

export const defaultTodoStatus: TodoStatus = 'todo'
export const todoStatusNames = Object.keys(todoStatuses) as TodoStatus[]

// A higher rank is more urgent
export const priorities = {
    low: { label: 'Low', rank: 1 },
    medium: { label: 'Medium', rank: 2 },
    high: { label: 'High', rank: 3 }
}

export type Priority = keyof typeof priorities

export const defaultPriority: Priority = 'medium'
export const priorityNames = Object.keys(priorities) as Priority[]

// What a user's todos show first
export const todoOrders = {
    due: { label: 'Due soonest' },
    priority: { label: 'Highest priority' },
    newest: { label: 'Newest' }
}

export type TodoOrder = keyof typeof todoOrders

export const todoOrderNames = Object.keys(todoOrders) as TodoOrder[]
