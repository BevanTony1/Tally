// The keys are what gets saved in todos.priority and users.todo_order, so don't rename keys that are in use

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

export const defaultTodoOrder: TodoOrder = 'newest'
export const todoOrderNames = Object.keys(todoOrders) as TodoOrder[]
