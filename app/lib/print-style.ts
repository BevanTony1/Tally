// While this is there, the browser prints only what has data-printed, with these rules for the page. A dialog can have locked the scrolling
// of the page, which would cut the paper off at the height of the screen.
export const getPrintStyle = (page: string) => `
@page { ${page} }
@media print {
    html, body { display: block !important; position: static !important; width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; background: white !important; color-scheme: light !important }
    body > :not([data-printed]) { display: none !important }
}`
