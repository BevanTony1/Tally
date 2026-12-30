import { maxImageBytes, maxImageSize, pngPrefix } from './image-options'

// Makes a picture small enough to save, as a PNG in text. Drawing it again also leaves out details like where a photo was taken.
// Throws when the browser can't read the file as a picture.
export async function shrinkImage(file: File){
    const image = await createImageBitmap(file)
    try {
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if(!context) throw new Error('This browser can\'t draw pictures')
        // A picture with many details can still be too large, so then it gets smaller again
        for(let size = maxImageSize; size >= 64; size = Math.floor(size * 0.8)){
            const scale = Math.min(1, size / Math.max(image.width, image.height))
            canvas.width = Math.max(1, Math.round(image.width * scale))
            canvas.height = Math.max(1, Math.round(image.height * scale))
            context.imageSmoothingQuality = 'high'
            context.drawImage(image, 0, 0, canvas.width, canvas.height)
            const text = canvas.toDataURL('image/png')
            if(text.startsWith(pngPrefix) && (text.length - pngPrefix.length) * 3 / 4 <= maxImageBytes) return text
        }
        throw new Error('The picture stays too large')
    } finally {
        image.close()
    }
}
