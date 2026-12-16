import type { BusinessProfile, Contact, InvoiceData, Order, Payment } from '@ezbiz/types';

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildInvoiceData(params: {
  business: BusinessProfile;
  order: Order;
  payments: Payment[];
  contact: Contact | null;
}): InvoiceData {
  const { business, order, payments, contact } = params;
  const currency = business.currency || 'PKR';
  const invoiceNumber = order.orderNumber.replace(/^ORD-/, 'INV-');
  const issuedAt = order.completedAt || order.createdAt;

  const lines: string[] = [
    `${business.businessName}`,
    business.address?.street
      ? `${business.address.street}, ${business.address.city}`
      : business.address?.city || '',
    `Phone: ${business.contactPhone}`,
    business.taxId ? `Tax / NTN: ${business.taxId}` : '',
    `----------------------------------------`,
    `Invoice: ${invoiceNumber} (Order ${order.orderNumber})`,
    `Date: ${new Date(issuedAt).toLocaleString('en-US')}`,
    `Status: ${order.status.toUpperCase()} | Payment: ${order.paymentStatus.toUpperCase()}`,
  ].filter(Boolean);

  if (contact || order.contactName) {
    lines.push(`Customer: ${contact?.name || order.contactName}`);
    if (contact?.phone || order.contactPhone) {
      lines.push(`Customer Phone: ${contact?.phone || order.contactPhone}`);
    }
  }

  lines.push(`----------------------------------------`);
  for (const item of order.items) {
    const discountNote = item.discount > 0 ? ` (-${formatMoney(item.discount, currency)})` : '';
    lines.push(
      `${item.productName} (${item.quantity} ${item.unit} x ${formatMoney(item.unitPrice, currency)})${discountNote} = ${formatMoney(item.lineTotal, currency)}`
    );
  }
  lines.push(`----------------------------------------`);
  lines.push(`Subtotal: ${formatMoney(order.subtotal, currency)}`);
  if (order.discountAmount > 0) {
    lines.push(`Discount: -${formatMoney(order.discountAmount, currency)}`);
  }
  if (order.taxAmount > 0) {
    lines.push(`Tax (${order.taxRate}%): ${formatMoney(order.taxAmount, currency)}`);
  }
  lines.push(`Total: ${formatMoney(order.totalAmount, currency)}`);
  lines.push(`Paid: ${formatMoney(order.paidAmount, currency)}`);
  lines.push(`Balance Due: ${formatMoney(order.balanceDue, currency)}`);

  if (payments.length > 0) {
    lines.push(`----------------------------------------`);
    lines.push(`Payments:`);
    for (const p of payments) {
      lines.push(
        `- ${formatMoney(p.amount, currency)} via ${p.method.replace('_', ' ')} (${new Date(p.paidAt).toLocaleDateString('en-US')})`
      );
    }
  }

  lines.push(`----------------------------------------`);
  lines.push(business.invoiceFooterNote || `Thank you for your business!`);

  return {
    invoiceNumber,
    issuedAt,
    business,
    contact,
    order,
    payments,
    formattedText: lines.join('\n'),
  };
}
