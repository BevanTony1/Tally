export type TransferLineValues = { itemId: string, quantity: string }

export type TransferValues = { fromId: string, toId: string, date: string, note: string, lines: TransferLineValues[] }
