export const companyRoute = '/company'

// The fields of Company Settings that the app reads, by fields.key. Added by the migration add_company_page.
export const companyFieldKeys = { name: 'company_name', currency: 'company_currency', email: 'company_email', logo: 'company_logo' }

// The code and the name are an option of the field, and saved with the settings. Don't change either.
// Only currencies with cents, because amounts have two decimals.
export const currencies = {
    PHP: { name: 'Philippine peso', sign: '₱' },
    USD: { name: 'US dollar', sign: '$' },
    EUR: { name: 'Euro', sign: '€' },
    GBP: { name: 'British pound', sign: '£' },
    AUD: { name: 'Australian dollar', sign: 'A$' },
    CAD: { name: 'Canadian dollar', sign: 'C$' },
    SGD: { name: 'Singapore dollar', sign: 'S$' },
    HKD: { name: 'Hong Kong dollar', sign: 'HK$' },
    MYR: { name: 'Malaysian ringgit', sign: 'RM' },
    THB: { name: 'Thai baht', sign: '฿' },
    IDR: { name: 'Indonesian rupiah', sign: 'Rp' },
    AED: { name: 'UAE dirham', sign: 'AED' }
}

export type Currency = keyof typeof currencies

// Until Company Settings was filled in
export const defaultCurrency: Currency = 'PHP'

// Like "PHP - Philippine peso"
export const currencyLabel = (currency: Currency) => `${currency} - ${currencies[currency].name}`

export const toCurrency = (label: unknown) => (Object.keys(currencies) as Currency[]).find((currency) => currencyLabel(currency) === label) ?? defaultCurrency

// The name is in the address, so a new logo isn't mistaken for the one the browser remembers
export const logoUrl = (logo: string) => `/api/company/logo?${new URLSearchParams({ name: logo })}`
