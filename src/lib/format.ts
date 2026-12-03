export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatINRWhole(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
