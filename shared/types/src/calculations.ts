export type OrderDiscountType = 'fixed' | 'percent';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface CalculableOrderLine {
  quantity: number;
  unitPrice: number;
  discount?: number;
}

export interface CalculatedOrderLine extends CalculableOrderLine {
  discount: number;
  grossTotal: number;
  lineTotal: number;
}

export interface OrderCalculationInput {
  items: CalculableOrderLine[];
  discountType?: OrderDiscountType;
  discountValue?: number;
  taxRate?: number;
  paidAmount?: number;
}

export interface OrderCalculationResult {
  items: CalculatedOrderLine[];
  subtotal: number;
  discountType: OrderDiscountType;
  discountValue: number;
  discountAmount: number;
  taxableAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function derivePaymentStatus(totalAmount: number, paidAmount: number): PaymentStatus {
  const total = roundMoney(Math.max(0, totalAmount));
  const paid = roundMoney(Math.max(0, paidAmount));
  if (total === 0) {
    return paid > 0 ? 'paid' : 'unpaid';
  }
  if (paid >= total) {
    return 'paid';
  }
  if (paid > 0) {
    return 'partial';
  }
  return 'unpaid';
}

export function calculateOrderTotals(input: OrderCalculationInput): OrderCalculationResult {
  const calculatedItems: CalculatedOrderLine[] = input.items.map((item) => {
    const qty = Math.max(0, item.quantity);
    const price = Math.max(0, item.unitPrice);
    const grossTotal = roundMoney(qty * price);
    const rawDiscount = Math.max(0, item.discount ?? 0);
    const clampedDiscount = roundMoney(Math.min(grossTotal, rawDiscount));
    const lineTotal = roundMoney(Math.max(0, grossTotal - clampedDiscount));
    return {
      quantity: qty,
      unitPrice: price,
      discount: clampedDiscount,
      grossTotal,
      lineTotal,
    };
  });

  const subtotal = roundMoney(calculatedItems.reduce((sum, item) => sum + item.lineTotal, 0));

  const discountType: OrderDiscountType = input.discountType === 'percent' ? 'percent' : 'fixed';
  const rawDiscountVal = Math.max(0, input.discountValue ?? 0);
  const discountValue =
    discountType === 'percent' ? Math.min(100, roundMoney(rawDiscountVal)) : roundMoney(rawDiscountVal);

  const discountAmount =
    discountType === 'percent'
      ? roundMoney(Math.min(subtotal, (subtotal * discountValue) / 100))
      : roundMoney(Math.min(subtotal, discountValue));

  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount));
  const taxRate = Math.min(100, Math.max(0, roundMoney(input.taxRate ?? 0)));
  const taxAmount = roundMoney((taxableAmount * taxRate) / 100);
  const totalAmount = roundMoney(taxableAmount + taxAmount);

  const paidAmount = roundMoney(Math.max(0, input.paidAmount ?? 0));
  const balanceDue = roundMoney(Math.max(0, totalAmount - paidAmount));
  const paymentStatus = derivePaymentStatus(totalAmount, paidAmount);

  return {
    items: calculatedItems,
    subtotal,
    discountType,
    discountValue,
    discountAmount,
    taxableAmount,
    taxRate,
    taxAmount,
    totalAmount,
    paidAmount,
    balanceDue,
    paymentStatus,
  };
}
