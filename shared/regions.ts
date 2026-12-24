export const regions = {
  US: { name:"United States", currency:"USD", locale:"en-US", code:"ZIP code", example:"75070" },
  IN: { name:"India", currency:"INR", locale:"en-IN", code:"PIN code", example:"560001" },
  GB: { name:"United Kingdom", currency:"GBP", locale:"en-GB", code:"Postcode", example:"SW1A 1AA" }
} as const;
export type Region = keyof typeof regions;
export function formatMoney(n:number,region:Region) {
  const {locale,currency}=regions[region];
  return n.toLocaleString(locale,{style:"currency",currency});
}
