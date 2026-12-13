import type { Transaction } from "@shared/schema";

const rules: Record<string, string[]> = {
  Travel: ["Compare the full booking price, including baggage, seat and cancellation charges.", "Check whether booking directly or through a portal changes the price and your card's reward eligibility."],
  Dining: ["Set a dining budget before choosing where to eat and compare menu prices before ordering.", "Check restaurant offers and card eligibility before paying, including any tip or service charge."],
  Groceries: ["Compare unit prices for the items you buy most often, including store brands.", "Check whether your card treats this shop as a supermarket or a warehouse before relying on a grocery bonus."],
  Gas: ["Compare nearby pump prices before your next fill-up and include the cost of any detour.", "Check whether a cash discount exceeds the rewards from paying by card."],
  Transit: ["Compare a pass with the total price of your usual trips before buying one.", "Compare public transit and rideshare totals for the same route, including booking charges."],
  Drugstores: ["Compare the same product size at other shops and check eligible store coupons.", "Check whether the purchase is coded as a pharmacy before relying on a drugstore reward rate."],
  "Online Shopping": ["Compare the delivered total, including shipping, before choosing a retailer.", "Check price history or wait before buying optional items, and review return deadlines."],
  Shopping: ["Use a shopping list and pause optional purchases before checkout.", "Compare the final total after coupons with another seller's price and return policy."],
  Streaming: ["Check when each service renews and whether you still watch or listen to it.", "Rotate subscriptions instead of paying for overlapping services you rarely use."],
  Entertainment: ["Compare the total ticket price including booking fees before checkout.", "Look for lower-priced showtimes and check whether a membership fits how often you attend."],
  Delivery: ["Compare pickup with the delivered checkout total, including service charges.", "Check whether a delivery membership's fee is justified by your actual order frequency."],
  Utilities: ["Review your bill for unused add-ons and ask the provider about lower-cost plans.", "Compare any card processing fee with the expected rewards before changing your payment method."],
  General: ["Review the receipt and assign a specific category so the reward comparison uses the right rate.", "Compare the entered rate with the issuer's terms and check exclusions before choosing a card."],
  Other: ["Check the merchant and receipt, then correct the category if a more specific one applies.", "Confirm this purchase was planned and review the card's base rate before using it again."],
};

export function categoryAdvice(category: string, rows: Transaction[]) {
  const tips = [...(rules[category] ?? rules.Other)];
  const top = [...rows].sort((a,b)=>b.amount-a.amount)[0];
  if (!top) return tips;
  const value = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(top.amount);
  const coffee = rows.find(t=>/starbucks|sbux|dunkin|coffee|cafe/i.test(t.merchant));
  const delivery = rows.find(t=>/doordash|uber.?eats|grubhub/i.test(t.merchant));
  const flight = rows.find(t=>/delta|united|airline|southwest/i.test(t.merchant));
  const hotel = rows.find(t=>/hotel|hilton|marriott|airbnb/i.test(t.merchant));
  if (coffee) tips.unshift(coffee.merchant + " is a coffee purchase to review. If optional, replace one visit with a drink from home.");
  if (delivery) tips.unshift("For " + delivery.merchant + ", compare pickup with delivery at checkout to see the actual fee difference.");
  if (category === "Travel" && flight) tips.unshift("For " + flight.merchant + ", compare fare bundles with the baggage and seat options you actually need.");
  if (category === "Travel" && hotel) tips.unshift("For " + hotel.merchant + ", compare the final stay price including cleaning, resort and cancellation charges.");
  tips.push("Your largest purchase in this category was " + value + " at " + top.merchant + ". Start by reviewing that receipt.");
  return tips;
}
