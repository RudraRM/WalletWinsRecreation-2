export const CATEGORIES = [
  "Travel", "Dining", "Groceries", "Gas", "Delivery", "Streaming",
  "Shopping", "Entertainment", "General", "Transit", "Drugstores",
  "Online Shopping", "Utilities", "Other",
] as const;

type Category = typeof CATEGORIES[number];

// Specific brands come before parent companies (Costco Gas, Uber Eats).
const rules: [Category, RegExp][] = [
  ["Groceries", /\b(?:tesco|sainsbury|asda|waitrose|morrisons|lidl|ocado|co-op food|big\s*basket|d\s*mart|reliance (?:fresh|smart)|blinkit|zepto|jiomart|swiggy instamart|h-e-b|wegmans|sprouts|safeway)/i],
  ["Delivery", /\b(?:swiggy|zomato|deliveroo|just eat|postmates|dunzo)\b/i],
  ["Transit", /\b(?:tfl|transport for london|national rail|trainline|irctc|ola cabs|rapido|delhi metro|fastag)\b/i],
  ["Travel", /\b(?:air india|indigo airlines|makemytrip|goibibo|oyo rooms|british airways|easyjet|ryanair|premier inn|hyatt)\b/i],
  ["Gas", /\b(?:indian\s*oil|iocl|hpcl|bpcl|bharat petroleum|petrol|esso|texaco)\b/i],
  ["Drugstores", /\b(?:boots|superdrug|apollo pharmacy|medplus|1mg|pharmeasy)\b/i],
  ["Utilities", /\b(?:airtel|jio fiber|reliance jio|bescom|british gas|octopus energy|thames water|vodafone|bt broadband)\b/i],
  ["Streaming", /\b(?:jiohotstar|hotstar|sonyliv|zee5|now tv|apple tv|paramount plus)\b/i],
  ["Online Shopping", /\b(?:flipkart|myntra|meesho|ajio|nykaa|asos|argos online)\b/i],
  ["Entertainment", /\b(?:pvr|inox|bookmyshow|odeon|cineworld|vue cinemas)\b/i],
  ["Dining", /\b(?:costa coffee|greggs|pret a manger|nando|cafe coffee day|haldiram|domino|kfc|subway)\b/i],
  ["Shopping", /\b(?:john lewis|marks (?:and|&) spencer|primark|argos|croma|reliance digital|westside|ikea|home depot|lowe.s)\b/i],
  ["Gas", /\b(shell|chevron|exxon(?:mobil)?|mobil|bp|fuel|gas(?:oline)?|sunoco|texaco|valero|arco)\b/i],
  ["Dining", /\b(starbucks|mcdonald|chipotle|dunkin|restaurant|cafe|coffee|pizza|taco|burger|dining|doordash|grubhub|uber\s*eats)/i],
  ["Drugstores", /\b(walgreens|cvs|rite aid|pharmacy|drugstore)\b/i],
  ["Transit", /\b(uber|lyft|metro|mta|amtrak|transit|railway|taxi|toll|parking)\b/i],
  ["Travel", /\b(delta|united|southwest|airlines?|hotel|airbnb|marriott|hilton|flight|travel|expedia)\b/i],
  ["Groceries", /\b(costco|whole\s*foods|trader joe|aldi|kroger|safeway|publix|supermarket|market|grocer)/i],
  ["Streaming", /\b(netflix|spotify|hulu|disney\+|youtube premium|prime video)/i],
  ["Online Shopping", /\b(amazon|amzn|ebay|etsy|shopify)/i],
  ["Utilities", /\b(utilities|electric|water bill|comcast|xfinity|verizon|at&t|internet)\b/i],
  ["Entertainment", /\b(movie|cinema|theatre|theater|concert|ticketmaster|amc)\w*/i],
  ["Delivery", /\b(instacart|delivery)\b/i],
  ["Shopping", /\b(target|walmart|best buy|shopping|store)\b/i],
];

export function categorize(description: string, supplied = ""): Category {
  return CATEGORIES.find(name => name.toLowerCase() === supplied.trim().toLowerCase())
    ?? rules.find(([, pattern]) => pattern.test(description))?.[0]
    ?? "Other";
}
