import { dateMark, findImportColumn, formulaError, importColumns, maxImportBytes, maxImportRows, type ImportColumn, type ImportData } from './import-options'

// Turns a CSV or Excel file into rows of text, in the browser

// What is wrong with a file, in words for the user
export class SpreadsheetError extends Error {}

const maxFileSize = 5_000_000

// Finds what is between the cells by looking at the first line, because that depends on the country of the computer
function findSeparator(text: string){
    const counts = { ',': 0, ';': 0, '\t': 0 }
    let isQuoted = false
    for(const character of text){
        if(character === '"') isQuoted = !isQuoted
        else if(isQuoted) continue
        else if(character === '\n' || character === '\r'){
            if(Object.values(counts).some((count) => count > 0)) break
        }
        else if(character in counts) counts[character as keyof typeof counts]++
    }
    return (Object.keys(counts) as (keyof typeof counts)[]).reduce((best, separator) => counts[separator] > counts[best] ? separator : best)
}

// Empty lines stay in, so the place of a row is the same as in the spreadsheet
export function parseCsv(text: string){
    const separator = findSeparator(text)
    const rows: string[][] = []
    let row: string[] = []
    let cell = ''
    let index = 0
    const endCell = () => {
        row.push(cell)
        cell = ''
    }
    const endRow = () => {
        endCell()
        rows.push(row)
        row = []
    }
    while(index < text.length){
        const character = text[index]
        // Only at the start of a cell, so 1/2" pipe is just text
        if(character === '"' && cell === ''){
            const startRow = rows.length + 1
            index++
            while(true){
                const end = text.indexOf('"', index)
                if(end === -1) throw new SpreadsheetError(`A cell in row ${startRow} starts with a " that is never closed.`)
                cell += text.slice(index, end)
                index = end + 1
                if(text[index] !== '"') break
                // Two of them are one that belongs to the text
                cell += '"'
                index++
            }
            // Anything up to the separator belongs to the cell too
            while(index < text.length && ![separator, '\n', '\r'].includes(text[index])) cell += text[index++]
        }
        else if(character === separator){
            endCell()
            index++
        }
        else if(character === '\n' || character === '\r'){
            endRow()
            index += text.startsWith('\r\n', index) ? 2 : 1
        }
        else {
            cell += character
            index++
        }
    }
    if(cell !== '' || row.length > 0) endRow()
    return rows
}

function decodeText(bytes: Uint8Array){
    if(bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes), isGuess: false }
    try {
        return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), isGuess: false }
    } catch {
        // What Excel on Windows uses when it isn't asked for UTF-8
        return { text: new TextDecoder('windows-1252').decode(bytes), isGuess: true }
    }
}

// Excel has 15 digits. It saves 1.1 as 1.1000000000000001, and only has zeros after the 15th digit of a longer code.
function toNumberText(saved: string){
    const number = Number(saved)
    if(!Number.isFinite(number)) return saved
    return Math.abs(number) >= 1e15 ? number.toExponential() : String(Number(number.toPrecision(15)))
}

// The package leaves out cells with a formula that failed or was never calculated, as if they were empty. This makes their error
// the text of the cell, so a price doesn't go missing without a word.
function showFormulaErrors(sheet: string){
    return sheet.replace(/<((?:\w+:)?c)(\s[^>]*[^>/])>([\s\S]*?)<\/\1>/g, (cell, tag: string, attributes: string, content: string) => {
        const type = /\st=["'](\w+)["']/.exec(attributes)?.[1] ?? 'n'
        const isUncalculated = type === 'n' && /<(?:\w+:)?f[\s/>]/.test(content) && !/<(?:\w+:)?v[^>]*>[^<]/.test(content)
        if(type !== 'e' && !isUncalculated) return cell
        const saved = /<(?:\w+:)?v[^>]*>([^<]*)/.exec(content)?.[1] ?? ''
        // Any other error gets a name that is recognized later
        const error = formulaError.test(saved) ? saved : '#VALUE!'
        return `<${tag}${attributes.replace(/\st=["']\w+["']/, '')} t="inlineStr"><is><t>${error}</t></is></${tag}>`
    })
}

async function readExcel(bytes: Uint8Array){
    // Only loaded for someone who chooses an Excel file. This version has no worker, which would need the code as it was written.
    const [{ readSheet }, { strFromU8, strToU8, unzipSync, zipSync }] = await Promise.all([import('read-excel-file/universal-single-thread'), import('fflate')])
    try {
        // An Excel file is a zip with texts
        const files = unzipSync(bytes, { filter: ({ name }) => /\.(xml|rels)$/.test(name) })
        for(const name of Object.keys(files)) if(name.includes('worksheets/') && name.endsWith('.xml')) files[name] = strToU8(showFormulaErrors(strFromU8(files[name])))
        const rows = await readSheet(zipSync(files, { level: 0 }), { parseNumber: toNumberText, trim: false })
        return rows.map((row) => row.map((cell) => cell === null ? '' : cell instanceof Date ? dateMark : typeof cell === 'boolean' ? (cell ? 'Yes' : 'No') : cell))
    } catch {
        throw new SpreadsheetError('This Excel file can\'t be read. Save it again as .xlsx or CSV, and choose that one.')
    }
}

const startsWith = (bytes: Uint8Array, start: number[]) => start.every((byte, index) => bytes[index] === byte)

// Looks at what is in the file, because its name can be wrong. isGuess is true when letters like ñ may be read wrong.
export async function readSpreadsheet(file: File): Promise<{ rows: string[][], isGuess: boolean }> {
    if(file.size > maxFileSize) throw new SpreadsheetError('This file is bigger than 5 MB. Split it into smaller ones.')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if(startsWith(bytes, [0x50, 0x4b])) return { rows: await readExcel(bytes), isGuess: false }
    // Old Excel files, and new ones with a password
    if(startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) throw new SpreadsheetError('This Excel file is too old or has a password. Save it as .xlsx without one, or as CSV.')
    const { text, isGuess } = decodeText(bytes)
    if(text.includes('\0')) throw new SpreadsheetError('This isn\'t a spreadsheet. Choose a CSV or Excel file.')
    return { rows: parseCsv(text), isGuess }
}

// Finds the columns by their names in the first row. Without canSeeCosts, the cost stays out of it. Ignored has the names of the columns that aren't used.
export function toImportData(rows: string[][], canSeeCosts: boolean): { data: ImportData, ignored: string[], isCostIgnored: boolean } {
    const isFilled = (row: string[]) => row.some((cell) => cell.trim() !== '')
    const headingIndex = rows.findIndex(isFilled)
    if(headingIndex === -1) throw new SpreadsheetError('This file is empty.')

    const columns: { name: ImportColumn, index: number }[] = []
    const ignored: string[] = []
    let isCostIgnored = false
    for(const [index, heading] of rows[headingIndex].entries()){
        const name = findImportColumn(heading)
        if(name === 'cost' && !canSeeCosts) isCostIgnored = true
        else if(name === undefined){
            if(heading.trim()) ignored.push(heading.trim())
        }
        else if(columns.some((column) => column.name === name)) throw new SpreadsheetError(`There are two columns for ${importColumns[name].label}. Remove one of them.`)
        else columns.push({ name, index })
    }
    const missing = (['name', 'sku'] as const).filter((name) => !columns.some((column) => column.name === name)).map((name) => importColumns[name].label)
    if(missing.length > 0) throw new SpreadsheetError(`The first row has to have the names of the columns. There is no column ${missing.join(' and no column ')}.`)

    const itemRows = rows.map((cells, index) => ({ row: index + 1, cells })).slice(headingIndex + 1).filter(({ cells }) => isFilled(cells))
    if(itemRows.length === 0) throw new SpreadsheetError('There are no items below the names of the columns.')
    if(itemRows.length > maxImportRows) throw new SpreadsheetError(`This file has ${itemRows.length.toLocaleString('en')} items. Split it into files of at most ${maxImportRows.toLocaleString('en')}.`)
    const data = {
        columns: columns.map(({ name }) => name),
        rows: itemRows.map(({ row, cells }) => ({ row, cells: columns.map(({ index }) => (cells[index] ?? '').replaceAll('\r\n', '\n').trim()) }))
    }
    if(new TextEncoder().encode(JSON.stringify(data)).length > maxImportBytes) throw new SpreadsheetError('This file has too much text to import at once. Split it into smaller ones.')
    return { data, ignored, isCostIgnored }
}
