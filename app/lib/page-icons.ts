import {
  RiBarChartLine, RiBookLine, RiBox3Line, RiCalendarLine, RiCheckboxLine, RiComputerLine, RiFileTextLine,
  RiFolderLine, RiGroupLine, RiHeartLine, RiHomeLine, RiImageLine, RiListUnordered,
  RiMailLine, RiNotification3Line, RiSettings3Line, RiShoppingCartLine, RiStarLine, RiTruckLine,
  RiArrowLeftRightLine, RiMapPinLine, RiAlertLine, RiArrowGoBackLine, RiCashLine,
  type RemixiconComponentType
} from "@remixicon/react"

// The key is what gets saved in pages.icon, so don't rename keys that are in use
export const pageIcons = {
  list: { label: 'List', Icon: RiListUnordered },
  computer: { label: 'Computer', Icon: RiComputerLine },
  settings: { label: 'Settings', Icon: RiSettings3Line },
  home: { label: 'Home', Icon: RiHomeLine },
  file: { label: 'File', Icon: RiFileTextLine },
  folder: { label: 'Folder', Icon: RiFolderLine },
  check: { label: 'Checkbox', Icon: RiCheckboxLine },
  calendar: { label: 'Calendar', Icon: RiCalendarLine },
  chart: { label: 'Chart', Icon: RiBarChartLine },
  users: { label: 'Users', Icon: RiGroupLine },
  mail: { label: 'Mail', Icon: RiMailLine },
  bell: { label: 'Bell', Icon: RiNotification3Line },
  book: { label: 'Book', Icon: RiBookLine },
  image: { label: 'Image', Icon: RiImageLine },
  box: { label: 'Box', Icon: RiBox3Line },
  cart: { label: 'Cart', Icon: RiShoppingCartLine },
  truck: { label: 'Truck', Icon: RiTruckLine },
  star: { label: 'Star', Icon: RiStarLine },
  pin: { label: 'Pin', Icon: RiMapPinLine },
  arrows: { label: 'Arrows', Icon: RiArrowLeftRightLine },
  return: { label: 'Return', Icon: RiArrowGoBackLine },
  cash: { label: 'Cash', Icon: RiCashLine },
  alert: { label: 'Alert', Icon: RiAlertLine },
  heart: { label: 'Heart', Icon: RiHeartLine },
} satisfies Record<string, { label: string, Icon: RemixiconComponentType }>

export type PageIconName = keyof typeof pageIcons

export const defaultPageIcon: PageIconName = 'list'
export const pageIconNames = Object.keys(pageIcons) as PageIconName[]

export function toPageIconName(name: string): PageIconName {
  return pageIconNames.find((iconName) => iconName === name) ?? defaultPageIcon
}
