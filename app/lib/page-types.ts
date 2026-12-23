// The key is what gets saved in pages.type, so don't rename keys that are in use
export const pageTypes = {
  multiple: {
    label: 'List',
    description: 'Users can add many entries, like Todo.'
  },
  single: {
    label: 'Single form',
    description: 'One form that is filled in once and updated, like Settings.'
  },
} satisfies Record<string, { label: string, description: string }>

export type PageType = keyof typeof pageTypes

export const defaultPageType: PageType = 'multiple'
export const pageTypeNames = Object.keys(pageTypes) as PageType[]

export function toPageType(name: string): PageType {
  return pageTypeNames.find((type) => type === name) ?? defaultPageType
}
