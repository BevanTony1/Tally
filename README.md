# Tally

An app for running a small business, growing into a small-scale ERP one part at a time.

- **Roles** decide which pages someone can open, and whether they can create, edit and delete there. Administrators make roles and add pages to them on the Roles page, and give users a role on the User page. Create the first administrator with `npm run create-super-admin`.
- **Items** is the catalog that the other parts will build on. A role can show every item, or only the ones someone added themselves. A new item can start with opening stock. Many items can be imported at once from a CSV or Excel file, after a check of every row. Roles that can open Purchase Orders or Reports also see what an item costs and its margin.
- **Other units** let an item be bought and sold in something else than it is counted in, like a box of 12. They are set on the item, each with its own price, or without one when it is only for buying. Stock stays in the unit of the item. Orders and sales keep the size they were made with, and have each item in one unit.
- **Barcodes** are set on the item, as many as it needs, each for the item itself or for one of its other units. A code is never used twice, and never the SKU of another item, so a scan finds one item. Scanners that type the code and press Enter work in the POS, receiving, stock counts, and every field that picks an item.
- **Costs** go first in, first out, at each location. Every delivery keeps the cost of its purchase order, and that also becomes the Cost per unit of the item. Opening stock, stock added by hand and what a count finds get the Cost per unit of that moment. Moved and returned stock keeps its cost. Correcting the cost of stock on the item also corrects the profit of what was sold from it.
- **Stock Entries** is the history of everything that came in or went out. What is on hand is the sum of it, and can't go below zero. Entries are never edited or deleted, a mistake is fixed with a new one. An item can only be deleted when it has no entries besides its opening stock, which is deleted with it.
- **Low Stock** lists the items with less on hand than their minimum, in all locations together, and how much is already on order. The minimum is set on the item, and an item without one is never listed. The list can also be shown on the dashboard.
- **Locations** are where the stock is, like a store or a warehouse. There is always at least one, and with only one the other screens don't ask for it. Stock can't go below zero in any of them. **Stock Transfers** move stock from one to another.
- **Stock Counts** compare what is on the shelf with what the app says, for all items or one category at a location. A filled in quantity is compared with the stock at that moment, so selling can go on meanwhile. Finishing adds a stock entry for each difference, and items that weren't filled in keep their stock. On a role, Create is for starting and filling in, Edit for finishing and Delete for removing an open count.
- **Suppliers**, **Purchase Orders** and **Receiving** are for buying. An order starts as a draft that can still be changed. Once it is ordered, what arrives is recorded in Receiving, all at once or in parts, and that adds the stock.
- **Supplier Bills** tell what still has to be paid to suppliers, and by when. A bill is for one or more deliveries of a supplier, and each delivery can be on one bill. The amount starts with what those cost on the purchase order, and can be changed, which doesn't change the cost of the stock. Payment terms on the supplier fill in the due date. Payments, also in parts, are only recorded. On a role, Create is for adding bills, Edit for changing them and adding payments, and Delete for removing bills and payments.
- **Expenses** are what was paid for other things than items, like rent and salaries, with a category, a date and how it was paid. Typing a new category in the form adds it, and the Categories screen renames and deletes them. A role can show every expense, or only the ones someone added themselves. Cash from a drawer is not taken off the shift by itself.
- **Point of Sale** is for selling at a counter, with one payment method or split over several, which it only records. A sale takes the stock out of the location that was chosen there, which the device remembers, and is refused when there isn't enough. A cart can be put on hold, and resumed by anyone who sells at that location. That reserves no stock, and the prices are those of the moment it is resumed. **Sales** is the history of it, which can't be changed.
- **Quotations** tell a customer what something will cost, until a date. They take no stock and count nowhere. One can be changed or deleted until an invoice is made from it, which starts with the quoted prices and uses the tax of that moment. Each gives one invoice at most, also after it expired. They print like invoices. On a role, Create is for making them, Edit for changing and Delete for deleting them, and making the invoice needs Create for Invoices.
- **Invoices** are sales that are paid later, with a due date and payments in parts. Making one takes the stock out and counts as a sale right away, also in Reports. It uses the tax from Accounting Settings, and the price can be changed for each line. What was sold can't be changed after that, only returned. They print on a full page, which the browser can save as PDF, and are not official invoices. On a role, Create is for making them, Edit for payments, the due date and the note, and Delete for removing payments.
- **Returns** is for what customers bring back, all at once or in parts. The refund is what was paid, with the price and tax of the sale, and can't be typed. For an invoice, it is taken off what is left to pay first. For each item you choose whether it goes back in stock. Reports take returns off the sales on the day they came back.
- **Shifts** tell whether the cash in the drawer is right. A cashier opens one with a starting amount, sells, and counts the cash at the end. Only then the app shows what was expected and the difference. Each cashier has their own shift. **Shift needed to sell** in Accounting Settings stops selling without one, and is off at first. Add Shifts, with the right to create, to the role of the cashiers before turning it on.
- **Receipts** can be printed after a sale, and later from Sales and Returns, through the print window of the browser. They are made for paper of 80 mm, so choose that for the printer. The details of the business and the text at the bottom come from Company Settings. They are not official invoices.
- **Payment Methods** are the ways to pay, like cash, card, e-wallet and bank transfer. Others can be added, and each one is for sales and returns, for bills and expenses, or for both. One that was used can't be deleted, only switched off. Cash is fixed, because the drawer and the change depend on it. Only cash counts for the drawer of a shift.
- **Accounting Settings** is where the tax on sales is set: none, included in the prices or added on top. Each sale keeps the tax it was made with.
- **Company Settings** has the name, logo and details of the business, and the currency of every amount. The name and logo are at the top of the sidebar. The currency can't change anymore once there are amounts. The logo is a file in `uploads/`, or in the folder set as `UPLOADS_DIR`. Keep and back up that folder together with the database. Hosting without a lasting disk, like Vercel, loses it.
- **Customers** can be picked in the Point of Sale, or left out for a walk-in. A cashier whose role can create customers can add one there too.
- **Reports** adds up sales, purchases, the value of the stock and its history, for a period, item, category or location, and exports that as CSV. Purchases count once they are received. The value adds up what each delivery that is left cost, and the sales show the profit without tax. What has no known cost is left out of both. Roles that see every expense also get a tab that adds those up, and shows what is left of the profit on sales.
- **Dashboard** has sections that an administrator adds, moves and resizes: short versions of lists, and figures. Today's sales, Best sellers and Stock value come from Reports and need access to that page, Open purchase orders needs Purchase Orders, and Bills to pay needs Supplier Bills. Everyone has the same sections, but only sees the ones of pages their role can open.
- **Knowledge base** explains every page to the people who use the app, and only shows what their role can open and do. The ? at the top of each page opens its explanation next to it. The texts are in `app/lib/help-texts.ts`. Pages that administrators make have a field for their own explanation.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
