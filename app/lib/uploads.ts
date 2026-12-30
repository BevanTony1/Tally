import 'server-only'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { maxImageBytes, maxImageSize, pngPrefix } from './image-options'

// Pictures that people add are files in this folder, and the database only has their names.
// The folder has to be kept and backed up together with the database.
const folder = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR || 'uploads')

// Only names made here, so a name can never point to another file
const isImageName = (name: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.png$/.test(name)

const imagePath = (name: string) => path.join(/* turbopackIgnore: true */ folder(), name)

const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// A PNG is a signature and then blocks: a length, a type, the data and a checksum. The first has the size, the last is IEND.
function isSmallPng(image: Buffer){
    if(!image.subarray(0, 8).equals(signature)) return false
    let hasPixels = false
    for(let start = 8; start + 12 <= image.length;){
        const length = image.readUInt32BE(start)
        const type = image.toString('latin1', start + 4, start + 8)
        const end = start + 12 + length
        if(end > image.length) return false
        if(start === 8){
            if(type !== 'IHDR' || length !== 13) return false
            const sides = [image.readUInt32BE(start + 8), image.readUInt32BE(start + 12)]
            if(sides.some((side) => side < 1 || side > maxImageSize)) return false
        }
        if(type === 'IDAT') hasPixels = true
        // Nothing can be hidden after the end
        if(type === 'IEND') return hasPixels && end === image.length
        start = end
    }
    return false
}

// Reads a picture as the form sends it, or null when it isn't one the browser can have made
export function parseImage(text: string){
    if(!text.startsWith(pngPrefix)) return null
    const encoded = text.slice(pngPrefix.length)
    if(encoded.length > Math.ceil(maxImageBytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null
    const image = Buffer.from(encoded, 'base64')
    return image.length <= maxImageBytes && isSmallPng(image) ? image : null
}

// Gives the name to save
export async function writeImage(image: Buffer){
    const name = `${randomUUID()}.png`
    await mkdir(/* turbopackIgnore: true */ folder(), { recursive: true })
    try {
        await writeFile(imagePath(name), image, { flag: 'wx' })
    } catch(error) {
        // A full disk can leave a part of the file. Nothing else can have this name, because it was made just now.
        await deleteImages([name])
        throw error
    }
    return name
}

// Null when the file isn't there, for example because the folder wasn't kept
export async function readImage(name: string){
    if(!isImageName(name)) return null
    try {
        return await readFile(imagePath(name))
    } catch(error) {
        if((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw error
    }
}

// A file that stays behind does no harm, so this never fails
export async function deleteImages(names: string[]){
    for(const name of names.filter(isImageName)){
        await rm(imagePath(name), { force: true }).catch((error) => console.error('Could not delete an uploaded picture', error))
    }
}
