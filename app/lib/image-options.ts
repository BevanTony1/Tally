// The browser makes a picture this small before sending it. The server only checks it.
export const maxImageSize = 512
// Sent as text it gets a third larger, and Server Actions take 1 MB at most
export const maxImageBytes = 500_000

// How a new picture is sent. A saved one is sent as the name of its file.
export const pngPrefix = 'data:image/png;base64,'
