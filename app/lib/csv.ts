import { isNumberColumn, type ReportColumn } from './report-options'

// A spreadsheet runs text that starts like this as a formula. The names of items can be anything, so a ' in front keeps those text.
const toSafeText = (text: string) => /^[=+\-@\t\r]/.test(text) ? `'${text}` : text

const toCell = (text: string) => /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text

export function toCsv(columns: ReportColumn[], rows: (string | null)[][]){
    const lines = [
        columns.map((column) => toCell(column.label)),
        ...rows.map((row) => row.map((cell, index) => toCell(isNumberColumn(columns[index]) ? cell ?? '' : toSafeText(cell ?? ''))))
    ]
    // Starts with a byte order mark. Without it, Excel reads letters like ñ wrong.
    return `\uFEFF${lines.map((line) => `${line.join(',')}\r\n`).join('')}`
}
