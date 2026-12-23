import {
  Bell, Book, Calendar, ChartColumn, Computer, FileText, Folder, Heart, House, Image, List, Mail,
  Settings, ShoppingCart, SquareCheck, Star, Users, type LucideIcon
} from "lucide-react"

// The key is what gets saved in pages.icon, so don't rename keys that are in use
export const pageIcons = {
  list: { label: 'List', Icon: List },
  computer: { label: 'Computer', Icon: Computer },
  settings: { label: 'Settings', Icon: Settings },
  home: { label: 'Home', Icon: House },
  file: { label: 'File', Icon: FileText },
  folder: { label: 'Folder', Icon: Folder },
  check: { label: 'Checkbox', Icon: SquareCheck },
  calendar: { label: 'Calendar', Icon: Calendar },
  chart: { label: 'Chart', Icon: ChartColumn },
  users: { label: 'Users', Icon: Users },
  mail: { label: 'Mail', Icon: Mail },
  bell: { label: 'Bell', Icon: Bell },
  book: { label: 'Book', Icon: Book },
  image: { label: 'Image', Icon: Image },
  cart: { label: 'Cart', Icon: ShoppingCart },
  star: { label: 'Star', Icon: Star },
  heart: { label: 'Heart', Icon: Heart },
} satisfies Record<string, { label: string, Icon: LucideIcon }>

export type PageIconName = keyof typeof pageIcons

export const defaultPageIcon: PageIconName = 'list'
export const pageIconNames = Object.keys(pageIcons) as PageIconName[]

export function toPageIconName(name: string): PageIconName {
  return pageIconNames.find((iconName) => iconName === name) ?? defaultPageIcon
}
