// vite.config.ts refuses to start or build when either setting is missing.
export const config = {
  merchantShortId: import.meta.env.VITE_MERCHANT_SHORT_ID,
  city: import.meta.env.VITE_PERMIT_CITY,
}
