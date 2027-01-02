import type { PageAction } from './page-access'
import type { MainRoute } from './page-routes'

// The texts of the knowledge base. They explain what the app does now, so change them together with the screens.
// Names of buttons and fields are written as they are on screen.

// Leaves something out for people it doesn't apply to
export type HelpCondition = {
    // Only for those who can do this on the page itself
    needs?: PageAction
    // Only for those who can open all of these, or can do something there, like ['/item', 'canEdit']. Needed for everything that names another page.
    pages?: (MainRoute | [MainRoute, PageAction])[]
    // Only for those who can see what things cost
    needsCosts?: boolean
}

export type HelpTask = HelpCondition & { title: string, steps: string[] }

export type HelpNote = HelpCondition & { text: string }

export type HelpText = {
    summary: string
    usedBy: string
    tasks: HelpTask[]
    notes: HelpNote[]
    // The pages it works with
    related: MainRoute[]
}

export type HelpFlow = { title: string, steps: { page: MainRoute, text: string }[] }

// For everyone, about the app as a whole
export const startText: HelpText = {
    summary: 'Tally keeps track of what a business has, buys and sells. Each part has its own page in the sidebar.',
    usedBy: 'Everyone',
    tasks: [
        { title: 'Open a page', steps: ['Click it in the sidebar. On a phone, open the sidebar with the button at the top left.'] },
        { title: 'Search for a page', steps: ['Press Search pages at the top, or Ctrl K (⌘K on a Mac), and type a part of its name.'] },
        { title: 'Get help on a page', steps: ['Press the ? at the top right. The explanation opens next to the page, so what you were doing stays there.'] },
        { title: 'Add something to a list', steps: ['Open the list.', 'Press the + at the top right.', 'Fill in the form and press Submit.'] },
        { title: 'Search in a list', steps: ['Type in the search field above the list.', 'Use the button in that field to search in one column only, or to choose how it has to match.'] },
        { title: 'Filter a list', steps: ['Some lists have a field next to the search, like Status or Type. Choose what you want to see.', 'Your choice is only for you, and is remembered on this device. Choose All, or All sections, to see everything again.'] },
        { title: 'Change your name or password', steps: ['Click your name at the top of the sidebar.', 'Choose Profile.', 'Change your name and press Save, or fill in Change password and press Submit.'] },
        { title: 'Switch between light and dark', steps: ['Click your name at the top of the sidebar.', 'Choose Theme, then Light, Dark or System.'] },
        { title: 'Sign out', steps: ['Click your name at the top of the sidebar.', 'Choose Signout.'] }
    ],
    notes: [
        { text: 'You only see the pages that your role can open. The + is missing when your role can\'t add anything there. An administrator can change your role.' },
        { text: 'In a form that changes something saved, Save only works once something is different. Undo goes back one step, and Reset goes back to what was saved.' },
        { text: 'Changing your password signs you out everywhere else.' }
    ],
    related: ['/dashboard']
}

// How pages work together. Steps on pages someone can't open are left out. They tell what happens on a page and not what to do, because people who can only view it read them too.
export const helpFlows: HelpFlow[] = [
    {
        title: 'Buying stock',
        steps: [
            { page: '/supplier', text: 'Who you buy from.' },
            { page: '/purchase', text: 'An order has the items, quantities and costs. Once it is placed, it can arrive.' },
            { page: '/receiving', text: 'Has what arrived, all at once or in parts.' },
            { page: '/stock', text: 'What arrived is added here by itself, with the type Received.' },
            { page: '/bill', text: 'Has what the supplier wants to be paid for the deliveries, by when, and what was paid.' }
        ]
    },
    {
        title: 'Selling',
        steps: [
            { page: '/item', text: 'Has the price of each item. Items without one can\'t be sold.' },
            { page: '/shift', text: 'A cashier can open a shift with the cash in the drawer, and close it by counting that cash.' },
            { page: '/pos', text: 'The cashier adds the items to the cart, takes the payment and completes the sale. A cart can be put on hold to help someone else first.' },
            { page: '/sale', text: 'Every completed sale is listed here.' },
            { page: '/quotation', text: 'Has the prices a customer was offered. When they say yes, it becomes an invoice.' },
            { page: '/invoice', text: 'For customers who pay later. Has when they have to pay, what they paid and what is left.' },
            { page: '/return', text: 'Has what customers brought back, and how much money they got back.' },
            { page: '/stock', text: 'What was sold is taken off here by itself, with the type Sold. What goes back in stock has the type Returned.' }
        ]
    },
    {
        title: 'Moving stock between locations',
        steps: [
            { page: '/location', text: 'The places where stock is kept.' },
            { page: '/transfer', text: 'Has where it came from, where it went, and what was moved.' },
            { page: '/stock', text: 'The move is added here by itself, with the types Moved out and Moved in.' }
        ]
    },
    {
        title: 'Checking what is on the shelf',
        steps: [
            { page: '/count', text: 'What is on the shelf is filled in, and compared with what the app says.' },
            { page: '/stock', text: 'Finishing a count adds every difference here by itself, with the types Found and Missing.' }
        ]
    },
    {
        title: 'Not running out',
        steps: [
            { page: '/item', text: 'Items that are always needed have a Minimum stock.' },
            { page: '/low-stock', text: 'Lists what is below its minimum, and how much is already on order.' },
            { page: '/purchase', text: 'What is short is ordered here.' }
        ]
    },
    {
        title: 'Letting someone new in',
        steps: [
            { page: '/role', text: 'Make a role with the pages they need, and what they can do there.' },
            { page: '/user', text: 'Add the user and choose that role.' }
        ]
    }
]

// One for every page of the app. A page without one doesn't pass the type check.
export const helpTexts: Record<MainRoute, HelpText> = {
    '/dashboard': {
        summary: 'The first thing you see after signing in. It shows short versions of the lists that matter most, and figures about sales and stock.',
        usedBy: 'Everyone',
        tasks: [
            { title: 'Open a whole list', steps: ['Press Open on its section. On a figure it opens the report or the list that it comes from.'] },
            { title: 'Change the period of the best sellers', pages: ['/report'], steps: ['Choose another one in the section Best sellers, like Last 7 days or This year.'] },
            { title: 'Choose what is on the dashboard', pages: ['/page'], steps: ['Press Edit dashboard.', 'Use Add section to show another list or figure, or the button on a section to remove it.', 'Drag a section onto another one to take its place, or to an empty spot with a dashed border. Every column can have its own number of sections.', 'Drag the edges of a section to make it higher or wider. A wide section covers more than one column.', 'Press Save.'] }
        ],
        notes: [
            { text: 'Everyone has the same sections in the same columns, but only sees those of pages their role can open.' },
            { text: 'Lists that can be shown are Todo, Items, Low Stock and the lists you made yourself.', pages: ['/page', '/todo', '/item', '/low-stock'] },
            { text: 'Figures that can be shown are Today\'s sales, Best sellers, Stock value and Open purchase orders. The first three are for roles with Reports, and the last one for roles with Purchase Orders.', pages: ['/page', '/report', '/purchase'] },
            { text: 'Bills to pay can be shown too, for roles with Supplier Bills.', pages: ['/page', '/bill'] },
            { text: 'Today\'s sales, Best sellers and Stock value are the same numbers as in Reports. So returns are taken off on the day they came back, and tax that is added on top isn\'t in them.', pages: ['/report'] },
            { text: 'Best sellers are the 10 items that brought in the most money. The period you choose is only for you, and is remembered on this device.', pages: ['/report'] },
            { text: 'Today\'s sales has bars for the last 7 days. In the lowest size it only has the numbers.', pages: ['/report'] },
            { text: 'Open purchase orders has the orders that were placed and didn\'t arrive completely. Still to come is what the missing part costs. An expected date that has passed is red.', pages: ['/purchase'] },
            { text: 'Bills to pay has what is left to pay to suppliers, and how much of that is overdue. The bills that are due first are at the top, and a due date that has passed is red.', pages: ['/bill'] }
        ],
        related: ['/todo', '/item', '/low-stock', '/report', '/purchase', '/bill']
    },
    '/knowledge-base': {
        summary: 'Explains what every page is for and how to use it.',
        usedBy: 'Everyone, and most of all people who are new',
        tasks: [
            { title: 'Find an explanation', steps: ['Choose a page from the list, or type a word in the search field. It also looks in the steps.'] },
            { title: 'Send an explanation to someone', steps: ['Open it, and copy the address from your browser.'] },
            { title: 'Explain a page you made yourself', pages: ['/page'], steps: ['Open Page and press the gear next to it.', 'Fill in What is this page for? and press Save.'] }
        ],
        notes: [{ text: 'You only see the pages your role can open, and what your role can do there.' }],
        related: []
    },
    '/todo': {
        summary: 'Your own list of things to do, with a due date, a priority and a status.',
        usedBy: 'Everyone who wants to keep track of their work',
        tasks: [
            { title: 'Add a todo', steps: ['Press the + at the top right.', 'Fill in the subject. The due date and the rest are optional.', 'Press Submit.'] },
            { title: 'Change the status', steps: ['Choose another one in the Status column. It is saved right away.'] },
            { title: 'Change or delete a todo', steps: ['Click its subject.', 'Change it and press Save, or press Delete.'] },
            { title: 'Change the order', steps: ['Choose what comes first with Show first. Or click the name of a column to sort by it, and click until the arrow is gone to stop that.', 'Both are remembered, the column only on this device.'] }
        ],
        notes: [
            { text: 'Nobody else sees your todos, and you don\'t see theirs.' },
            { text: 'Todos that are done or cancelled go to the end of the list, and are never overdue.' }
        ],
        related: ['/dashboard']
    },
    '/page': {
        summary: 'Manages the pages of the app. You can also make your own, for things the app has no page for.',
        usedBy: 'Administrators, and others who set up the app',
        tasks: [
            { title: 'Make a page', steps: ['Press the + at the top right.', 'Fill in a name, a route like /assets, a section and an icon.', 'Fill in What is this page for?, so others can read it in the Knowledge base.', 'On the tab Type, choose List for many entries, or Single form for one form that is updated.', 'Press Submit.'] },
            { title: 'Change the type or the explanation of a page', steps: ['Press the gear next to it.', 'Change it and press Save.'] },
            { title: 'Change an icon', steps: ['Choose another one in the Icon column. It is saved right away.'] },
            { title: 'Rearrange the sidebar', steps: ['Press Edit sidebar at the bottom of the sidebar.', 'Drag pages and sections, rename sections, or add new ones.', 'Press Save.'] }
        ],
        notes: [
            { text: 'Only administrators see a new page, until it is added to other roles. If you aren\'t one, your own role gets it too.' },
            { text: 'A list with more than one entry can\'t become a single form.' },
            { text: 'A section can only be deleted from the sidebar when it has no pages.' }
        ],
        related: ['/role', '/dashboard']
    },
    '/user': {
        summary: 'The people who can sign in, and the role each of them has.',
        usedBy: 'Administrators',
        tasks: [
            { title: 'Add someone', steps: ['Press the + at the top right.', 'Fill in their name, email, a password and a role.', 'Press Submit, and tell them the password yourself.'] },
            { title: 'Change someone\'s role', steps: ['Choose another one in the Role column. It is saved right away.'] },
            { title: 'Give someone a new password', steps: ['Open the user.', 'Fill in Set new password and press Submit.', 'Tell them the password yourself, because the app doesn\'t send it.'] },
            { title: 'Delete someone', steps: ['Open the user and press Delete.'] }
        ],
        notes: [
            { text: 'You can\'t change your own role.' },
            { text: 'Deleting someone also deletes their todos.' },
            { text: 'A new password signs them out everywhere.' }
        ],
        related: ['/role']
    },
    '/role': {
        summary: 'A role decides which pages someone can open, and what they can do there.',
        usedBy: 'Administrators',
        tasks: [
            { title: 'Make a role', steps: ['Press the + at the top right and fill in a name, like Cashier.', 'Press Add page for each page they need.', 'Choose for each page whether they can create, edit and delete.', 'Press Submit.', 'Give people the role on the User page.'] },
            { title: 'Change what a role can do', steps: ['Open the role.', 'Add or remove pages, or change the checkboxes, and press Save. It works right away for everyone with the role.'] },
            { title: 'Limit someone to their own items', steps: ['Open the role and add Items.', 'Choose Only their own under Records, and press Save.'] }
        ],
        notes: [
            { text: 'A new page on a role can only be viewed, until you turn on more.' },
            { text: 'Someone limited to their own items only sees those on most other pages too, like Stock Entries and Reports. That only works while the role has the Items page. Without it, they see every item there.' },
            { text: 'Receiving and Sales always show every item.' },
            { text: 'Only their own also works for Shifts. Then someone only sees the shifts they opened. With All and the right to create, they can also close the shift of someone else.', pages: ['/shift'] },
            { text: 'For Stock Counts, Create is for starting and filling in, Edit for finishing and Delete for removing an open one. Finishing changes the stock.', pages: ['/count'] },
            { text: 'For Supplier Bills, Create is for adding bills, Edit for changing them and adding payments, and Delete for removing bills and payments. Whoever can open it sees what the deliveries cost.', pages: ['/bill'] },
            { text: 'For Invoices, Create is for making them, which also takes the items out of the stock. Edit is for adding payments and changing the due date and the note, and Delete for removing payments. Whoever can create them can change the prices.', pages: ['/invoice'] },
            { text: 'For Quotations, Create is for making them, Edit for changing them and Delete for deleting them. Making an invoice from one needs Create for Invoices.', pages: ['/quotation'] },
            { text: 'Only their own also works for Expenses. Then someone only sees the expenses they added. The tab Expenses in Reports needs both pages on the role, with All under Records for Expenses.', pages: ['/expense'] },
            { text: 'A role with Purchase Orders or Reports sees what things cost and what you earn, also on Items. Other roles don\'t.' },
            { text: 'The figures on the dashboard go by the role too. Today\'s sales, Best sellers and Stock value need Reports, Open purchase orders needs Purchase Orders, and Bills to pay needs Supplier Bills.' },
            { text: 'Everyone can open the dashboard, the Knowledge base and their profile, also without a role. Only administrators can open User and Roles.' },
            { text: 'The administrator role can\'t be changed. A role that someone has can\'t be deleted.' }
        ],
        related: ['/user', '/page']
    },
    '/accounting': {
        summary: 'Sets the tax on sales, and whether a cashier needs an open shift to sell.',
        usedBy: 'Owners and bookkeepers',
        tasks: [
            { title: 'Set the tax', needs: 'canEdit', steps: ['Choose No tax, Included in prices or Added on top under Tax.', 'Fill in the rate, like 12, and a name, like VAT.', 'Press Save.'] },
            { title: 'Make a shift needed to sell', needs: 'canEdit', pages: ['/shift'], steps: ['Check that the role of every cashier has Shifts, with the right to create.', 'Turn on Shift needed to sell and press Save.'] }
        ],
        notes: [
            { text: 'It counts for new sales. Each sale keeps the tax it was made with.' },
            { text: 'Until this is filled in, sales have no tax.' },
            { text: 'While Shift needed to sell is off, someone can also sell without a shift. That cash isn\'t counted for a drawer.' }
        ],
        related: ['/company', '/pos', '/sale', '/shift']
    },
    '/payment-method': {
        summary: 'The ways to pay, like cash, card or a bank transfer. Each one can be for sales and returns, for bills and expenses, or for both.',
        usedBy: 'Owners and bookkeepers',
        tasks: [
            { title: 'Add a payment method', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in a Name, like GCash.', 'Tick under Can be chosen for where it is used.', 'Press Submit.'] },
            { title: 'Rename a payment method', needs: 'canEdit', steps: ['Open it, change the Name and press Save. What was saved with it gets the new name too, also on receipts that are printed again.'] },
            { title: 'Stop using a payment method', needs: 'canEdit', steps: ['Open it.', 'Take the tick away at Sales and returns, Bills and expenses, or both.', 'Press Save. What was saved with it stays the same.'] },
            { title: 'Delete a payment method', needs: 'canDelete', steps: ['Open it and press Delete. That only works when it was never used.'] }
        ],
        notes: [
            { text: 'Cash can\'t be changed or deleted, because the cash drawer and the change depend on it.' },
            { text: 'The app only writes down how something was paid. It doesn\'t take or send any money.' },
            { text: 'A sale can still be refunded with the method it was paid with, also after that was switched off.', pages: ['/return'] },
            { text: 'Cashiers don\'t need this page to use the payment methods.' }
        ],
        related: ['/pos', '/return', '/shift', '/bill', '/expense']
    },
    '/company': {
        summary: 'Has the details of your business: the name, logo, address, phone, email and tax number, the currency, and the text on receipts.',
        usedBy: 'Owners',
        tasks: [
            { title: 'Fill in your business', needs: 'canCreate', steps: ['Fill in Business name, and check Currency.', 'Fill in the rest if you want.', 'Press Save. The name is then at the top of the sidebar.'] },
            { title: 'Add or replace the logo', needs: 'canEdit', steps: ['Press Choose picture, or Replace, under Logo.', 'Choose a PNG, JPG or WebP picture. A large one is made smaller by itself.', 'Press Save.'] },
            { title: 'Choose what is on receipts', needs: 'canEdit', steps: ['Fill in Address, Phone, Email and Tax number. What is empty is left out.', 'Fill in Receipt text for the bottom, like a thank you or how long items can be returned.', 'Press Save.'] },
            { title: 'Take the logo away', needs: 'canEdit', steps: ['Press Remove under Logo, and press Save. The sidebar shows the first letter of the name instead.'] }
        ],
        notes: [
            { text: 'Everyone who is signed in sees the name, the logo and the currency. The other details are only on this page and on receipts, so whoever can print those sees them too.' },
            { text: 'Receipts always have the details as they are now, also when an older sale is printed again.' },
            { text: 'Invoices have these details too, but not the Receipt text.', pages: ['/invoice'] },
            { text: 'With more than one location, a receipt has the name of the location, and its address when that is filled in.', pages: ['/location'] },
            { text: 'The receipts are for a printer with paper of 80 mm. They are not registered with a tax office, so ask your accountant whether you need something else.' },
            { text: 'Currency can only be changed as long as there are no items with a price, purchase orders, sales, shifts or expenses. Amounts are never converted.' },
            { text: 'Until this is filled in, amounts are in Philippine pesos.' }
        ],
        related: ['/accounting']
    },
    '/return': {
        summary: 'What customers brought back, and the money they got back for it.',
        usedBy: 'Cashiers and managers',
        tasks: [
            { title: 'Take something back', needs: 'canCreate', steps: ['Press the + at the top right, fill in the Sale number and press Next.', 'Fill in how many came back under Came back now, or press Return everything.', 'Turn off Back in stock for what can\'t be sold again, like something damaged.', 'Choose under Refunded by how the money is paid back.', 'Check the Refund and press Submit. It says once more how much to give back.'] },
            { title: 'Start from the sale', needs: 'canCreate', pages: ['/sale'], steps: ['Open the sale and press Return items.'] },
            { title: 'Correct a return', needs: 'canCreate', pages: ['/pos'], steps: ['Sell the same items again in the Point of Sale. Returns can\'t be changed or deleted.'] },
            { title: 'Print a receipt for the customer', steps: ['Open the return and press Print receipt. It shows what came back and the refund, without the note.'] },
            { title: 'Look up a return', steps: ['Search by number, sale, customer or item.', 'Open it to see what came back, and whether it went back in stock.'] }
        ],
        notes: [
            { text: 'The refund is what the customer paid, with the price and the tax of that sale. It can\'t be typed.' },
            { text: 'For an invoice, what came back is taken off what is left to pay first. Only what the customer paid too much is given back.', pages: ['/invoice'] },
            { text: 'Never more can come back than was sold. A sale can be returned in parts.' },
            { text: 'What comes back is counted in the unit it was sold in. Half a box is 0.5.' },
            { text: 'When only a part of the same item is damaged, make two returns: one with Back in stock and one without.', needs: 'canCreate' },
            { text: 'Every refund but cash is only written down. Pay the money back on your own device.', needs: 'canCreate' },
            { text: 'A return is paid back in one way. For a sale with a split payment, the form shows how it was paid and starts with what paid the most. To pay back in two ways, make two returns.', needs: 'canCreate' },
            { text: 'A cash refund counts for the open shift of whoever records it, when that is at the same location. Without one it isn\'t counted for a drawer. The form says which it is.', needs: 'canCreate' },
            { text: 'Services have no stock, so nothing goes back for those.' },
            { text: 'With more than one location, you choose where it came back. It starts with where it was sold.', needs: 'canCreate' },
            { text: 'Reports take a return off the sales on the day it came back.', pages: ['/report'] },
            { text: 'What goes back in stock gets the cost it was sold for.', needsCosts: true },
            { text: 'The list shows the newest 500 returns.' }
        ],
        related: ['/sale', '/pos', '/stock', '/shift']
    },
    '/report': {
        summary: 'Adds up your sales, purchases and stock, for the period, item, category or location you choose.',
        usedBy: 'Owners, managers and bookkeepers',
        tasks: [
            { title: 'See how much was sold or bought', steps: ['Choose the tab Sales or Purchases.', 'Choose a Period, or Custom to pick the days yourself.', 'Choose with Group by whether a row is an item, a category, a day or a month.'] },
            { title: 'See what the stock is worth', steps: ['Choose the tab Stock value.', 'Pick another day under At the end of to see what it was worth then.'] },
            { title: 'See how much you earned', steps: ['Choose the tab Sales and a Period.', 'Look at Profit. It is the amount without tax, minus what those items cost.'] },
            { title: 'See what is left after your expenses', pages: ['/expense'], steps: ['Choose the tab Expenses and a Period. The tab is there when your role can see every expense.', 'Look at Left after expenses. It is the profit on sales in that period, minus the expenses.', 'Choose with Group by whether a row is a category, a day or a month.'] },
            { title: 'Find out what happened to an item', steps: ['Choose the tab Stock history and pick the item.', 'Choose Every entry under Group by to see each change.'] },
            { title: 'Open a report in Excel or Google Sheets', steps: ['Set the filters.', 'Press Export CSV, and open the file.'] }
        ],
        notes: [
            { text: 'Returns are taken off the sales on the day they came back, also when the sale was earlier. So a period can be below zero. Sold and Returned then show both parts.' },
            { text: 'Purchases count once they arrived, not when they were ordered.' },
            { text: 'Every delivery keeps its own cost, and what came in first goes out first. The value at cost adds up what is left of them, and Cost is the average.' },
            { text: 'Items without a cost are left out of the value at cost. Fill in Cost per unit on the item to include them.', pages: [['/item', 'canEdit']] },
            { text: 'Sales of items without a cost are left out of Cost and Profit. Without a known cost shows how much that is.' },
            { text: 'Something that came back and went in stock again takes its cost off too. Something damaged doesn\'t, so it lowers the profit.' },
            { text: 'Filling in or correcting a cost also changes the profit of earlier sales.' },
            { text: 'The profit on sales is without tax, and expenses are what was paid, with tax. Sales without a known cost are not in the profit. The tab Expenses then shows how much that is.', pages: ['/expense'] },
            { text: 'Profit on sales and Left after expenses are hidden when you choose a category, or when your role only sees its own items.', pages: ['/expense'] },
            { text: 'Invoices count as sales on their invoice date, also while they aren\'t paid.', pages: ['/invoice'] },
            { text: 'The value at price always uses today\'s price.' },
            { text: 'The screen shows at most 500 rows. The totals and the export have all of them.' },
            { text: 'The filters are in the address, so you can bookmark a report.' },
            { text: 'The dashboard can show today\'s sales, the best sellers and the stock value. An administrator adds them with Edit dashboard.' }
        ],
        related: ['/sale', '/receiving', '/stock', '/expense']
    },
    '/item': {
        summary: 'Everything you buy, keep or sell. The other pages choose from this list.',
        usedBy: 'Whoever manages the products and prices',
        tasks: [
            { title: 'Add an item', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in a name, a SKU, which is your own code for it, and a unit.', 'Fill in Price per unit if you sell it.', 'Leave Has stock off for things you don\'t keep, like services.', 'Fill in Opening stock with how many you have now, and press Submit.'] },
            { title: 'Add many items from a spreadsheet', needs: 'canCreate', steps: ['Press Import above the list, and then Download template.', 'Fill in one item per row in Excel or Google Sheets. Only Name and SKU are needed.', 'Save it as .xlsx or CSV, press Choose file and choose it. You see what would happen with each row, and nothing is saved yet.', 'If a row has a mistake, fix it in the spreadsheet and choose the file again.', 'If it asks for Opening stock at, choose the location where the stock is.', 'Press the Import button at the top right.'] },
            { title: 'Get a warning before it runs out', needs: 'canEdit', pages: ['/low-stock'], steps: ['Open the item.', 'Fill in Minimum stock and press Save. With less than that, it is on the Low Stock page.'] },
            { title: 'Change a price', needs: 'canEdit', steps: ['Open the item.', 'Change Price per unit and press Save. Earlier sales keep the price they were made with.'] },
            { title: 'Buy or sell it in another unit, like a box of 12', needs: 'canEdit', steps: ['Open the item, choose the tab Other units and press Add unit.', 'Choose the Unit, and fill in How many are in one, like 12.', 'Fill in Price for one if you sell it like that. Leave it empty when you only buy it like that.', 'Press Save.'] },
            { title: 'Add the barcodes of an item', needs: 'canEdit', steps: ['Open the item, choose the tab Barcodes and press Add barcode.', 'Scan the barcode, or type it. A scanner that presses Enter starts the next line by itself.', 'Choose the Unit it is on, like the box. Without other units there is nothing to choose.', 'Press Save.'] },
            { title: 'Fill in what an item costs you', needs: 'canEdit', needsCosts: true, steps: ['Open the item.', 'Fill in Cost per unit. The margin is below it.', 'Press Save. It counts for what comes in from then on, and for stock that had no cost yet.'] },
            { title: 'Correct the cost of stock you have', needs: 'canEdit', needsCosts: true, steps: ['Open the item, and find it in Cost of the stock.', 'Press the pencil, fill in the right cost and press Save. The profit of what was sold from it changes too.'] },
            { title: 'Delete an item', needs: 'canDelete', steps: ['Open the item and press Delete.'] }
        ],
        notes: [
            { text: 'How many you have can\'t be changed here. Add a stock entry instead.', pages: [['/stock', 'canCreate']] },
            { text: 'What came in first goes out first, at each location. So the stock can have several costs, and Cost of the stock on the item shows them.', needsCosts: true },
            { text: 'The newest delivery changes Cost per unit by itself. The cost of a purchase order can\'t be corrected here.', needsCosts: true },
            { text: 'Leave Cost per unit empty when you don\'t know it. 0 means it was free.', needsCosts: true },
            { text: 'The margin is what is left of the price without tax, after taking off Cost per unit. It is red when the price is below the cost.', needsCosts: true },
            { text: 'Stock is always counted in the Unit of the item, also when you buy or sell it in another one. So 2 boxes of 12 are 24 pieces.' },
            { text: 'Changing how many are in one only counts for new orders and sales.', needs: 'canEdit' },
            { text: 'A draft order keeps the number it was saved with. Open it and press Save to use the new one.', pages: [['/purchase', 'canEdit']] },
            { text: 'To change the Unit of an item that has other units, remove those first, on the tab Other units.', needs: 'canEdit' },
            { text: 'Two items can\'t have the same SKU or barcode, and a barcode can\'t be the SKU of another item. So a scan always finds one item.' },
            { text: 'Scanning works with a scanner that types the code and presses Enter, like most of them do. The camera of a phone doesn\'t work.' },
            { text: 'Searching the list finds an item by its barcode too.' },
            { text: 'An import only adds new items. A row with a SKU that is already there is skipped, and that item stays as it is.', needs: 'canCreate' },
            { text: 'An import adds all new items or nothing, at most 2,000 at once. The opening stock in a file goes to one location.', needs: 'canCreate' },
            { text: 'Write prices in an import like 1200.50, without a comma or currency sign.', needs: 'canCreate' },
            { text: 'An item that was bought, sold, moved or corrected can\'t be deleted, because the history needs it. One in a quotation can\'t be deleted either. One in a held sale can\'t be deleted until that is resumed or deleted.' },
            { text: 'Depending on your role, you see every item or only the ones you added.' }
        ],
        related: ['/stock', '/low-stock', '/pos', '/purchase']
    },
    '/stock': {
        summary: 'The history of everything that came in or went out. What is on hand is all of it added up.',
        usedBy: 'Warehouse and store staff',
        tasks: [
            { title: 'Add or take off stock by hand', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the item or scan it in that field, and choose Stock in or Stock out.', 'Fill in the quantity, the date and a reason, like Damaged.', 'Press Submit.'] },
            { title: 'Fix a mistake', needs: 'canCreate', steps: ['Add a new entry that does the opposite. Entries can\'t be changed or deleted.'] },
            { title: 'Correct many items at once', pages: [['/count', 'canCreate']], steps: ['Start a count on the Stock Counts page. It adds the entries once it is finished.'] },
            { title: 'Find entries', steps: ['Use the search field, or choose a Type.'] }
        ],
        notes: [
            { text: 'Buying, selling, returning, moving and counting stock add their own entries, so don\'t add those again.' },
            { text: 'The quantity is in the unit of the item, also after scanning the barcode of a box. That unit is shown below the item.', needs: 'canCreate' },
            { text: 'Stock can\'t go below zero, in any location.' },
            { text: 'What you add by hand gets the Cost per unit of the item. Stock out takes what came in first.', needsCosts: true },
            { text: 'With more than one location, you also choose where the stock is.' },
            { text: 'The list shows the newest 500 entries.' }
        ],
        related: ['/item', '/count', '/transfer', '/receiving', '/report']
    },
    '/location': {
        summary: 'The places where you keep stock, like a store or a warehouse.',
        usedBy: 'Owners and managers',
        tasks: [
            { title: 'Add a location', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in a name, and an address if you want.', 'Press Submit.'] },
            { title: 'Change a location', needs: 'canEdit', steps: ['Open it, change it and press Save.'] },
            { title: 'Delete a location', needs: 'canDelete', steps: ['Open it and press Delete.'] }
        ],
        notes: [
            { text: 'With one location, the other pages don\'t ask for it. From two on, they do.' },
            { text: 'A location that was used or has a held sale can\'t be deleted, and there is always at least one.' }
        ],
        related: ['/transfer', '/stock']
    },
    '/transfer': {
        summary: 'Moves stock from one location to another.',
        usedBy: 'Warehouse and store staff',
        tasks: [
            { title: 'Move stock', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose From and To.', 'Choose or scan the items, and fill in how many in the unit that is shown. Add item adds another line.', 'Press Submit. The stock is moved right away.'] },
            { title: 'Fix a mistake', needs: 'canCreate', steps: ['Move it back with a new transfer. Transfers can\'t be changed or deleted.'] },
            { title: 'See what was moved', steps: ['Open the transfer from the list.'] }
        ],
        notes: [
            { text: 'You need at least two locations.' },
            { text: 'You can\'t move more than there is.' }
        ],
        related: ['/location', '/stock']
    },
    '/count': {
        summary: 'Compares what is on the shelf with what the app says, and corrects the stock.',
        usedBy: 'Warehouse and store staff',
        tasks: [
            { title: 'Start a count', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose All items or one category.', 'Press Submit. The stock doesn\'t change yet.'] },
            { title: 'Fill in what you count', needs: 'canCreate', steps: ['Open the count.', 'Fill in how many there are and press Enter. That saves it, and goes to the next item.', 'Fill in 0 when there is none. Leave empty what you didn\'t count.', 'Look at Difference. If it is a surprise, count again and fill in the right number.'] },
            { title: 'Count with a scanner', needs: 'canCreate', steps: ['Click the search field and scan the barcode of the item, or its SKU.', 'Fill in how many there are and press Enter. Also after scanning a box, count in the unit that is shown with the item.', 'Scan the next one.'] },
            { title: 'See what is left to count', steps: ['Open the count, and choose Not counted under Show. This device remembers it for each count.'] },
            { title: 'Finish a count', needs: 'canEdit', steps: ['Open the count and check the differences.', 'Press Finish count, read what will change, and press Finish count again.'] },
            { title: 'Delete a count', needs: 'canDelete', steps: ['Open the count and press Delete. Only an open one can be deleted, and the stock doesn\'t change.'] }
        ],
        notes: [
            { text: 'Fill in a number right after counting. It is compared with the stock at that moment, so what is sold or received later doesn\'t matter. With numbers from paper that you type in later, what was sold in between looks like a difference.', needs: 'canCreate' },
            { text: 'What was expected is only shown after an item is filled in.' },
            { text: 'You can stop and continue later, and count together with others.', needs: 'canCreate' },
            { text: 'Items that nobody filled in keep their stock.' },
            { text: 'Don\'t also correct a difference with a stock entry. Finishing the count would correct it again.', pages: [['/stock', 'canCreate']] },
            { text: 'An item can only be in one open count for each location. An item that is added after the start isn\'t in it.' },
            { text: 'What is found gets the Cost per unit of the item. What is missing is taken from what came in first.', needsCosts: true },
            { text: 'A finished count can\'t be changed.' }
        ],
        related: ['/stock', '/item', '/location']
    },
    '/low-stock': {
        summary: 'The items you have less of than their minimum, with the ones closest to running out first.',
        usedBy: 'Whoever orders new stock',
        tasks: [
            { title: 'See what to order', steps: ['Look at Short, which is how many you need to get back to the minimum.', 'Look at On order, so you don\'t order something twice.'] },
            { title: 'Put an item on this list', pages: [['/item', 'canEdit']], steps: ['Open the item on the Items page.', 'Fill in Minimum stock and press Save. It is listed once there is less than that.'] }
        ],
        notes: [
            { text: 'The stock of all locations together counts.' },
            { text: 'An item without a minimum is never listed.' },
            { text: 'An item leaves the list by itself, once there is enough.' }
        ],
        related: ['/item', '/purchase']
    },
    '/supplier': {
        summary: 'The companies and people you buy from.',
        usedBy: 'Whoever does the buying',
        tasks: [
            { title: 'Add a supplier', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in the name. The contact person, phone, email, payment terms and address are optional.', 'Press Submit.'] },
            { title: 'Change a supplier', needs: 'canEdit', steps: ['Open it, change it and press Save.'] },
            { title: 'Fill in the due date of bills by itself', needs: 'canEdit', pages: ['/bill'], steps: ['Open the supplier.', 'Fill in Payment terms in days, like 30, and press Save. New bills are then due that many days after the bill date.'] },
            { title: 'Delete a supplier', needs: 'canDelete', steps: ['Open it and press Delete.'] }
        ],
        notes: [{ text: 'A supplier with purchase orders can\'t be deleted.' }],
        related: ['/purchase', '/bill']
    },
    '/purchase': {
        summary: 'What you ordered from suppliers, what it costs, and how much of it arrived.',
        usedBy: 'Whoever does the buying',
        tasks: [
            { title: 'Create an order', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the supplier and the order date.', 'Choose or scan the items, with the quantity and the cost per unit. Add item adds another line. Scanning a box also chooses that unit.', 'If an item has other units, choose the one you order in under Unit. The quantity and the cost are then for that unit, like a box.', 'Press Submit. The order is a draft now.'] },
            { title: 'Place an order', needs: 'canEdit', steps: ['Open the draft and check it.', 'Press Place order. From then on, it can be received.', 'Send the order to the supplier yourself, because the app doesn\'t.'] },
            { title: 'Change an order that was placed', needs: 'canEdit', steps: ['Open it and press Back to draft. This works until something arrived.', 'Change it, press Save, and place it again.'] },
            { title: 'Stop waiting for the rest', needs: 'canEdit', steps: ['Open the order and press Cancel order. What arrived already stays in stock.'] },
            { title: 'Record what arrived', pages: [['/receiving', 'canCreate']], steps: ['Open the order and press Receive.'] }
        ],
        notes: [
            { text: 'An order doesn\'t add stock. Only receiving it does.' },
            { text: 'Each item can be in an order once, so in one unit.' },
            { text: 'Draft can still be changed, Ordered is on its way, Partly received still misses something, and Received is complete.' },
            { text: 'A draft keeps how many are in a unit, like a box of 12, from when it was saved. If that changed on the item, the line shows the new number, and Save uses it.', needs: 'canEdit' },
            { text: 'Only a draft can be deleted.', needs: 'canDelete' },
            { text: 'The dashboard can show the open orders and what they still cost. An administrator adds that with Edit dashboard.' }
        ],
        related: ['/supplier', '/receiving', '/item']
    },
    '/receiving': {
        summary: 'Records what arrived from a purchase order, and adds it to the stock.',
        usedBy: 'Whoever unpacks the deliveries',
        tasks: [
            { title: 'Receive a delivery', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the purchase order.', 'Fill in under Arrived now what is really there.', 'Fill in the number of the delivery note if you have one, and press Submit.'] },
            { title: 'Receive with a scanner', needs: 'canCreate', steps: ['Choose the purchase order, and click the field Scan an item.', 'Scan the barcode of an item, or its SKU. That goes to its line and selects Arrived now.', 'Fill in how many arrived in the unit of that line, and press Enter. Then scan the next one.', 'Check the other lines too. They start with everything that is still open, also when you didn\'t scan them.', 'Press Submit.'] },
            { title: 'Receive the rest later', needs: 'canCreate', steps: ['Do the same again when it arrives. Still open shows what is missing.'] },
            { title: 'See an earlier delivery', steps: ['Open it from the list.'] },
            { title: 'Add the bill of a delivery', pages: [['/bill', 'canCreate']], steps: ['Open the delivery from the list and press Add bill. When it has a bill already, its number is under Bill.'] }
        ],
        notes: [
            { text: 'Only orders that were placed can be received, not drafts.' },
            { text: 'You can\'t receive more than was ordered.' },
            { text: 'Fill in what arrived in the unit of the order, like boxes. The stock is added in the unit of the item, like pieces.' },
            { text: 'If something is missing from a box, receive the whole box and take off what is missing with a stock entry.', pages: [['/stock', 'canCreate']] },
            { text: 'The stock gets the cost of the purchase order. It also becomes the Cost per unit of the item, unless a newer delivery was recorded already.', needsCosts: true },
            { text: 'A delivery can\'t be changed later.' },
            { text: 'Fix a mistake with a stock entry.', pages: [['/stock', 'canCreate']] }
        ],
        related: ['/purchase', '/stock', '/bill']
    },
    '/bill': {
        summary: 'What you still have to pay your suppliers, and by when. Each bill is for one or more deliveries.',
        usedBy: 'Whoever pays the suppliers, and bookkeepers',
        tasks: [
            { title: 'Add a bill', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the supplier, and tick the deliveries that are on the bill.', 'Check the Amount. It starts with what those deliveries cost, so change it when there is something else on the bill, like shipping or tax.', 'Fill in the Bill number, and check the Bill date and the Due date.', 'Press Submit.'] },
            { title: 'Add a payment', needs: 'canEdit', steps: ['Open the bill.', 'Fill in the Amount paid under Add a payment. It starts with everything that is left.', 'Choose the date and the Method, and press Submit.'] },
            { title: 'See what has to be paid first', steps: ['Open the list. The bills that are due first are at the top.', 'Choose Overdue under Status for the ones that are late.'] },
            { title: 'Change a bill', needs: 'canEdit', steps: ['Open it, change it and press Save.'] },
            { title: 'Remove a payment that was a mistake', needs: 'canDelete', steps: ['Open the bill and press Remove next to the payment.'] },
            { title: 'Delete a bill', needs: 'canDelete', steps: ['Remove its payments first.', 'Open it and press Delete. Its deliveries have no bill again after that.'] }
        ],
        notes: [
            { text: 'The app only records payments. Send the money yourself.' },
            { text: 'A bill is overdue from the day after its due date, until all of it is paid. The date is red then.' },
            { text: 'Above the list it says how many deliveries have no bill yet.' },
            { text: 'A delivery can be on one bill only. All deliveries on a bill are from the same supplier.' },
            { text: 'The supplier and the deliveries of a bill can\'t be changed.' },
            { text: 'To change those, delete the bill and add it again. That only works without payments on it.', needs: 'canDelete', pages: [['/bill', 'canCreate']] },
            { text: 'You can\'t pay more than what is left, and the amount of a bill can\'t be less than what was paid.', needs: 'canEdit' },
            { text: 'The amount of a bill doesn\'t change what your stock cost. That comes from the purchase order.' },
            { text: 'Cash from a drawer isn\'t taken off the shift by itself. Add it there with Cash in or out.', pages: [['/shift', 'canCreate']] },
            { text: 'With payment terms on the supplier, the due date is filled in.', pages: ['/supplier'] },
            { text: 'The dashboard can show what is left to pay. An administrator adds that with Edit dashboard.' },
            { text: 'Payment Methods has what can be chosen under Method.', pages: ['/payment-method'] },
            { text: 'The list has all bills to pay, and after that the 500 newest paid ones.' }
        ],
        related: ['/receiving', '/supplier', '/purchase']
    },
    '/expense': {
        summary: 'What you paid for things that aren\'t items, like rent, electricity and salaries.',
        usedBy: 'Owners, bookkeepers, and whoever pays for something',
        tasks: [
            { title: 'Add an expense', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in the Amount, and check the Date. That is the day it was paid.', 'Choose a Category and the Method.', 'Fill in Paid to and Note if you want, and press Submit.'] },
            { title: 'Add a category', needs: 'canCreate', steps: ['Type its name under Category in the form of an expense.', 'Choose Add with that name. It is added once you save the expense.'] },
            { title: 'Find an expense', steps: ['Search by category, date, amount or who was paid.', 'Choose a Category next to the search to only see those.'] },
            { title: 'Change an expense', needs: 'canEdit', steps: ['Open it, change it and press Save.'] },
            { title: 'Delete an expense', needs: 'canDelete', steps: ['Open it and press Delete.'] },
            { title: 'Rename a category', needs: 'canEdit', steps: ['Press Categories above the list. That button is only there when you can see every expense.', 'Press Rename, change the name and press Save. Its expenses get the new name too.'] },
            { title: 'Delete a category', needs: 'canDelete', steps: ['Press Categories above the list. That button is only there when you can see every expense.', 'Press Delete. That only works when no expense has the category.'] }
        ],
        notes: [
            { text: 'Only add what was paid already. The app doesn\'t send any money.' },
            { text: 'The amount is everything you paid, with the tax in it.' },
            { text: 'What you buy to sell belongs in Purchase Orders, because that also adds the stock and its cost.', pages: ['/purchase'] },
            { text: 'Cash from a drawer isn\'t taken off the shift by itself. Add it there with Cash in or out.', pages: [['/shift', 'canCreate']] },
            { text: 'Your role can be limited to your own expenses. Then you only see the ones you added.' },
            { text: 'Changing or deleting an expense also changes the reports of that period.', pages: ['/report'] },
            { text: 'The tab Expenses in Reports adds them up, and shows what is left of the profit on sales. It is there when you can see every expense.', pages: ['/report'] },
            { text: 'Payment Methods has what can be chosen under Method.', pages: ['/payment-method'] },
            { text: 'The list shows the newest 500 expenses.' }
        ],
        related: ['/report', '/bill', '/shift']
    },
    '/pos': {
        summary: 'The checkout. Sells items at the counter and takes them off the stock.',
        usedBy: 'Cashiers',
        tasks: [
            { title: 'Sell something', steps: ['Tap the items, or scan their barcode or SKU. The barcode of a box adds a box.', 'Change the quantity in the cart if needed. For an item that is sold in several units, choose the unit there too, like a box.', 'Choose under Payment how the customer pays, like Cash or Card.', 'For cash, fill in Amount received, or press Exact. The change is shown.', 'Press Complete sale.'] },
            { title: 'Split a payment', steps: ['Press Split payment, and choose every way the customer pays with.', 'Fill in the amount of each. Rest fills in what is left.', 'For cash, fill in what you got under Cash received. The change is shown.', 'Press Complete sale.'] },
            { title: 'Print a receipt', steps: ['Press Print receipt in the window that shows the change.', 'Choose the receipt printer and print.', 'Press New sale for the next customer.'] },
            { title: 'Add the customer to a sale', steps: ['Search for them under Customer. Leave it empty for a walk-in.'] },
            { title: 'Add a new customer', pages: [['/customer', 'canCreate']], steps: ['Press the button next to the customer field.', 'Fill in a name and press Add customer. The rest can be filled in later.'] },
            { title: 'Help someone else first', steps: ['Press Hold above the cart.', 'Fill in a Note to recognize whose it is, like the color of their jacket, or leave it empty.', 'Press Hold sale. The cart is empty for the next customer.'] },
            { title: 'Continue a held sale', steps: ['Press Held sales in the cart. It is only there when something is on hold at this location.', 'Find the sale and press Resume. With something in the cart, hold or clear that first.', 'Take the payment and press Complete sale.'] },
            { title: 'Remove a held sale', steps: ['Press Held sales, and then Delete at the sale that nobody comes back for.'] },
            { title: 'Start over', steps: ['Press Clear above the cart.'] },
            { title: 'Open your shift', pages: [['/shift', 'canCreate']], steps: ['Press Open shift above the items.', 'Fill in the cash that is in the drawer under Starting amount, and press Open shift.'] },
            { title: 'Put cash in the drawer or take it out', pages: [['/shift', 'canCreate']], steps: ['Press Cash in or out.', 'Choose Taken out or Put in, fill in the Amount and the Reason, and press Save.'] },
            { title: 'Close your shift', pages: [['/shift', 'canCreate']], steps: ['Finish, hold or clear the sale, and press Close shift.', 'Count the cash, fill it in under Counted cash and press Next.', 'Check the amount and press Close shift. The difference is then shown.'] }
        ],
        notes: [
            { text: 'A completed sale can\'t be changed, so check the cart first.' },
            { text: 'To correct a sale, return the items and sell them again.', pages: [['/return', 'canCreate']] },
            { text: 'Everything but cash is only written down. Take the payment on your own device.' },
            { text: 'The payments have to add up to the total. Only cash can be more, because that gives change.' },
            { text: 'Payment Methods has the ways to pay that can be chosen here.', pages: ['/payment-method'] },
            { text: 'With more than one location, choose where you are selling. This device remembers it. During a shift you sell at the location of that shift.' },
            { text: 'When it says that selling needs an open shift and there is no button to open one, an administrator has to add Shifts to your role, with the right to create.' },
            { text: 'Items without a price or without enough stock can\'t be sold.' },
            { text: 'A sale has each item in one unit. For a box and some loose pieces, make two sales or sell it all by the piece. Scanning the other one shows a message and adds nothing.' },
            { text: 'If the connection is lost, press Try again. The sale is never made twice.' },
            { text: 'A held sale keeps the items, the customer and the note. It has the prices of the moment you resume it, and the payment is filled in then.' },
            { text: 'Items on hold are not reserved, so someone else can buy them. The cart shows it when there isn\'t enough left.' },
            { text: 'Everyone who sells at the same location sees its held sales, and can resume or delete them. A sale with items your role can\'t see is left out.' },
            { text: 'Held sales stay until someone resumes or deletes them, also after closing a shift.' },
            { text: 'Reloading the page empties the cart, also when it was resumed. Hold it first to keep it. A sale that got no answer stays, so you can still press Try again.' }
        ],
        related: ['/sale', '/return', '/shift', '/customer', '/item']
    },
    '/sale': {
        summary: 'Everything that was sold, with the items, the payment and who sold it.',
        usedBy: 'Cashiers and managers',
        tasks: [
            { title: 'Look up a sale', steps: ['Search by number, customer, item or cashier.', 'Open it to see what was sold, the tax, how it was paid, and the change that was given.'] },
            { title: 'Print a receipt again', steps: ['Press the printer at the end of the row, or open the sale and press Print receipt. Only sales that were paid at the counter have a receipt.'] },
            { title: 'Take something back', pages: [['/return', 'canCreate']], steps: ['Open the sale and press Return items.'] }
        ],
        notes: [
            { text: 'Sales can\'t be changed or deleted.' },
            { text: 'A sale on an invoice has the number of that invoice under Payment. What was paid for it is on the Invoices page, where it can be printed too.', pages: ['/invoice'] },
            { text: 'Partly returned and Returned tell that something came back. The sale itself keeps its total, and shows for each item what came back and what is left.' },
            { text: 'Each sale keeps the prices and the tax of that moment.' },
            { text: 'A receipt shows the sale as it was, also after something came back. The return has a receipt of its own.', pages: ['/return'] },
            { text: 'The list shows the newest 500 sales.' },
            { text: 'Use Reports for older ones, added up.', pages: ['/report'] }
        ],
        related: ['/pos', '/invoice', '/return', '/customer', '/report']
    },
    '/quotation': {
        summary: 'Tells customers what something will cost, before they buy it. It becomes an invoice when they say yes.',
        usedBy: 'Whoever offers prices to customers',
        tasks: [
            { title: 'Make a quotation', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the Customer, and fill in until when the prices count under Valid until.', 'Choose or scan the items and fill in how many. Add item adds another line.', 'Check the Price per unit. It starts with the price of the item, and can be changed for this quotation.', 'Check the Total and press Submit.'] },
            { title: 'Print a quotation or save it as PDF', steps: ['Open the quotation and press Print quotation.', 'Choose your printer, or choose to save as PDF in the print window of your browser.'] },
            { title: 'Change a quotation', needs: 'canEdit', steps: ['Open the quotation, change it and press Save.'] },
            { title: 'Make an invoice when the customer says yes', pages: [['/invoice', 'canCreate']], steps: ['Open the quotation and press Create invoice. The customer, the items, the prices and the note are filled in.', 'Fill in the Due date. Change or remove lines when the customer takes something else.', 'Press Submit. Now the items are taken out of the stock.'] },
            { title: 'See which ones are still open', steps: ['Choose Open or Expired under Status in the list.'] },
            { title: 'Delete a quotation', needs: 'canDelete', steps: ['Open the quotation and press Delete.'] }
        ],
        notes: [
            { text: 'A quotation takes nothing out of the stock and keeps nothing aside. It isn\'t a sale, so it isn\'t in the reports.' },
            { text: 'Open can still become an invoice. Expired is the same, but after the date of Valid until. Invoiced has an invoice.' },
            { text: 'An expired quotation can still become an invoice for the same prices. The form warns you first.', pages: [['/invoice', 'canCreate']] },
            { text: 'One quotation becomes one invoice. After that it can\'t be changed or deleted.' },
            { text: 'The prices of the quotation stay, also when the price of an item changes.' },
            { text: 'The quotation has the tax of when it was saved last, and an invoice has the tax of when it is made. The form tells you when those differ.', pages: [['/invoice', 'canCreate']] },
            { text: 'Each item can be in a quotation once, in one unit.', needs: 'canCreate' },
            { text: 'The details of your business on the paper come from Company Settings.', pages: ['/company'] },
            { text: 'The list has all quotations without an invoice, and after that the 500 newest invoiced ones.' }
        ],
        related: ['/invoice', '/customer', '/item']
    },
    '/invoice': {
        summary: 'Sales that customers pay later. Each invoice has a due date, what was paid and what is left to pay.',
        usedBy: 'Whoever sells to customers that pay later, and bookkeepers',
        tasks: [
            { title: 'Make an invoice', needs: 'canCreate', steps: ['Press the + at the top right.', 'Choose the Customer, and check the Invoice date and the Due date.', 'Choose or scan the items and fill in how many. Add item adds another line.', 'Check the Price per unit. It starts with the price of the item, and can be changed for this invoice.', 'Check the Total and press Submit. The items are taken out of the stock right away.'] },
            { title: 'Make an invoice from a quotation', needs: 'canCreate', pages: ['/quotation'], steps: ['Open the quotation and press Create invoice.', 'Check what is filled in, choose the Due date and press Submit.'] },
            { title: 'Print an invoice or save it as PDF', steps: ['Open the invoice and press Print invoice.', 'Choose your printer, or choose to save as PDF in the print window of your browser.'] },
            { title: 'Add a payment', needs: 'canEdit', steps: ['Open the invoice.', 'Fill in the Amount paid under Add a payment. It starts with everything that is left.', 'Choose the date and the Method, and press Submit.'] },
            { title: 'See who has to pay first', steps: ['Open the list. The invoices that are due first are at the top.', 'Choose Overdue under Status for the ones that are late.'] },
            { title: 'Change the due date or the note', needs: 'canEdit', steps: ['Open the invoice, change it under Due date and note, and press Save.'] },
            { title: 'Take something back, or correct a mistake', pages: [['/return', 'canCreate']], steps: ['Open the invoice and press Return items.', 'Fill in what came back and press Submit. It is taken off what is left to pay first, and only what was paid too much is given back.'] },
            { title: 'Remove a payment that was a mistake', needs: 'canDelete', steps: ['Open the invoice and press Remove next to the payment.'] }
        ],
        notes: [
            { text: 'An invoice counts as a sale on its invoice date, also while it isn\'t paid. It is in Sales too.', pages: ['/sale'] },
            { text: 'Reports count an invoice on its invoice date, also while it isn\'t paid.', pages: ['/report'] },
            { text: 'What was sold on an invoice can\'t be changed, and an invoice can\'t be deleted.' },
            { text: 'An invoice is overdue from the day after its due date, until all of it is paid. The date is red then.' },
            { text: 'Returned tells that everything came back, so there is nothing to pay.' },
            { text: 'You can\'t add more than what is left to pay. The app only records payments.', needs: 'canEdit' },
            { text: 'A cash payment counts for your open shift. The form says which one it is. When a shift is needed to sell, it is needed to take cash for an invoice too.', needs: 'canEdit' },
            { text: 'A payment can\'t be removed once its shift was closed, or when its money was given back with a return.', needs: 'canDelete' },
            { text: 'The tax comes from Accounting Settings. Each invoice keeps the tax it was made with.', pages: ['/accounting'] },
            { text: 'An item without a price can be sold here by typing one. Other units of an item need a price of their own.', needs: 'canCreate' },
            { text: 'With more than one location, you choose where the items are taken from.', needs: 'canCreate' },
            { text: 'The details of your business on the paper come from Company Settings.', pages: ['/company'] },
            { text: 'The address, phone and email of the customer are printed when they are filled in on the Customers page.', pages: ['/customer'] },
            { text: 'The invoices are not registered with a tax office, so ask your accountant whether you need something else.' },
            { text: 'The list has all invoices that still have to be paid, and after that the 500 newest other ones.' }
        ],
        related: ['/quotation', '/customer', '/sale', '/return', '/payment-method']
    },
    '/shift': {
        summary: 'Tells whether the cash in the drawer is right. A shift starts with an amount, and ends with counting.',
        usedBy: 'Cashiers and managers',
        tasks: [
            { title: 'Open a shift', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in the cash that is in the drawer under Starting amount.', 'Press Submit. Your sales count for this shift from now on.'] },
            { title: 'Put cash in or take it out', needs: 'canCreate', steps: ['Open the shift.', 'Choose Taken out or Put in, and fill in the Amount and the Reason.', 'Press Submit.'] },
            { title: 'Close a shift', needs: 'canCreate', steps: ['Open the shift and count all the cash in the drawer.', 'Fill it in under Counted cash and press Next.', 'Check the amount and press Close shift. Now you see what was expected, and the difference.'] },
            { title: 'Explain a difference', needs: 'canCreate', steps: ['Open the closed shift, fill in the Note and press Save.'] },
            { title: 'Look up a shift', steps: ['Search by number, cashier, date or difference.', 'Open it to see how the expected amount is made up.'] }
        ],
        notes: [
            { text: 'Expected is the starting amount, with cash sales, cash for invoices and cash put in added, and cash refunds and cash taken out subtracted.' },
            { text: 'An expense that was paid with cash from the drawer isn\'t taken off by itself. Add it with Cash in or out.', needs: 'canCreate', pages: ['/expense'] },
            { text: 'Short means there was less cash than expected, and over means there was more.' },
            { text: 'Only cash counts for the drawer. Of a split payment that is the cash part. A closed shift shows the other payment methods separately.' },
            { text: 'While a shift is open, nobody sees here what should be in the drawer. That keeps the count honest.' },
            { text: 'You can have one open shift at a time, at one location. Two people who share a drawer each need their own shift, one after the other.', needs: 'canCreate' },
            { text: 'A closed shift can\'t be opened again, and cash in or out can\'t be changed. Correct a mistake with the same amount the other way, before closing.', needs: 'canCreate' },
            { text: 'Sales without an open shift aren\'t in any shift. Accounting Settings can make a shift needed to sell.', pages: ['/accounting'] },
            { text: 'The list shows the newest 500 shifts.' }
        ],
        related: ['/pos', '/return', '/sale', '/accounting']
    },
    '/customer': {
        summary: 'The people you sell to, so you know who bought something.',
        usedBy: 'Cashiers and whoever keeps in touch with customers',
        tasks: [
            { title: 'Add a customer', needs: 'canCreate', steps: ['Press the + at the top right.', 'Fill in the name. The phone, email and address are optional.', 'Press Submit.'] },
            { title: 'Change a customer', needs: 'canEdit', steps: ['Open them, change it and press Save.'] },
            { title: 'Delete a customer', needs: 'canDelete', steps: ['Open them and press Delete.'] }
        ],
        notes: [
            { text: 'A sale doesn\'t need a customer.' },
            { text: 'An invoice needs one. Their address, phone and email are printed on it.', pages: ['/invoice'] },
            { text: 'A quotation needs one too, with the same details on the paper.', pages: ['/quotation'] },
            { text: 'A customer with sales, a quotation or a held sale can\'t be deleted.' }
        ],
        related: ['/pos', '/sale', '/quotation', '/invoice']
    }
}
