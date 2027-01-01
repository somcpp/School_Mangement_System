/** Rupees as people write them. Whole rupees unless there are paise. */
export const rupees = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Short enough for a tile: ₹83,000 stays as it is, ₹8,29,700 becomes ₹8.3 lakh. */
export const shortRupees = (amount: number) => {
  const say = (value: number, unit: string) => `₹${value.toFixed(value < 100 ? 1 : 0).replace(/\.0$/, '')} ${unit}`;
  if (amount >= 1e7) return say(amount / 1e7, 'crore');
  if (amount >= 1e5) return say(amount / 1e5, 'lakh');
  return rupees(Math.round(amount));
};
