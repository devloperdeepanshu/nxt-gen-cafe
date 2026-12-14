import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateTime, formatDuration, formatTime } from './formatters';

function pdfMoney(val) {
  const num = Number(val || 0);
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

export function downloadInvoicePdf({ invoice, extensions = [], transactions = [], cafeSettings = {} }) {
  const doc = new jsPDF();
  const cafeName = cafeSettings?.cafeName || 'NXT GEN GAMING CAFÉ';
  const cafeAddress = cafeSettings?.cafeAddress || '';
  const cafePhone = cafeSettings?.cafePhone || '';

  doc.setFontSize(18);
  doc.setTextColor(30, 41, 59);
  doc.text(cafeName, 14, 18);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  if (cafeAddress) doc.text(cafeAddress, 14, 24);
  if (cafePhone) doc.text(`Phone: ${cafePhone}`, 14, 29);

  doc.setFontSize(14);
  doc.setTextColor(79, 70, 229);
  doc.text(`INVOICE ${invoice.invoiceNumber}`, 196, 18, { align: 'right' });
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Issued: ${formatDateTime(invoice.issuedAt)}`, 196, 24, { align: 'right' });
  doc.text(`Status: ${invoice.paymentStatus}`, 196, 29, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(14, 34, 196, 34);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Customer Details', 14, 42);
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Name: ${invoice.customerName}`, 14, 48);
  doc.text(`Mobile: ${invoice.customerMobile}`, 14, 53);
  doc.text(`Staff: ${invoice.staffName}`, 14, 58);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Gaming Session', 115, 42);
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Station: ${invoice.stationName} (${invoice.deviceType})`, 115, 48);
  doc.text(`Rate: ${pdfMoney(invoice.hourlyRate)}/hr`, 115, 53);
  doc.text(`Window: ${formatTime(invoice.startTime)} - ${formatTime(invoice.endTime)}`, 115, 58);

  const lineItems = [
    [
      'Original Gaming Session',
      `${formatTime(invoice.startTime)} - ${formatTime(invoice.originalEndTime)}`,
      formatDuration(invoice.originalMinutes),
      pdfMoney(invoice.originalAmount)
    ]
  ];

  extensions.forEach((ext, idx) => {
    lineItems.push([
      `Extension #${idx + 1} (${ext.actionType === 'reactivate' ? 'Reactivated' : 'Extended'} by ${ext.extendedBy})`,
      `${formatTime(ext.previousEndTime)} -> ${formatTime(ext.newEndTime)}`,
      `+${formatDuration(ext.additionalMinutes)}`,
      pdfMoney(ext.calculatedCharge)
    ]);
  });

  autoTable(doc, {
    startY: 66,
    head: [['Description', 'Time Range', 'Duration', 'Amount']],
    body: lineItems,
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229] }
  });

  let y = doc.lastAutoTable.finalY + 8;
  const summaryRows = [
    ['Original Amount', pdfMoney(invoice.originalAmount)],
    ['Extension Charges', pdfMoney(invoice.extensionCharges)],
    ['Discount', `- ${pdfMoney(invoice.discountAmount)}`],
    [`Tax (${invoice.taxRate || 0}%)`, pdfMoney(invoice.taxAmount)],
    ['Adjustments', pdfMoney(invoice.adjustmentTotal || 0)],
    ['Final Bill Amount', pdfMoney(invoice.finalAmount)],
    ['Amount Paid', pdfMoney(invoice.amountPaid)],
    ['Refunded Amount', pdfMoney(invoice.refundedAmount || 0)],
    ['Outstanding Balance', pdfMoney(invoice.pendingAmount)]
  ];

  autoTable(doc, {
    startY: y,
    body: summaryRows,
    theme: 'plain',
    margin: { left: 110 },
    styles: { fontSize: 9, cellPadding: 2 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } }
  });

  if (transactions.length > 0) {
    y = doc.lastAutoTable.finalY + 8;
    autoTable(doc, {
      startY: y,
      head: [['Date', 'Type', 'Method', 'Staff', 'Reason', 'Amount']],
      body: transactions.map((t) => [
        formatDateTime(t.transactionDate),
        t.type.toUpperCase(),
        t.paymentMethod,
        t.recordedBy,
        t.reason || '—',
        pdfMoney(t.amount)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59] },
      styles: { fontSize: 8 }
    });
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export function exportBillingHistoryExcel(invoices) {
  const rows = invoices.map((inv) => ({
    'Invoice Number': inv.invoiceNumber,
    'Customer Name': inv.customerName,
    'Mobile Number': inv.customerMobile,
    'Gaming Device': inv.deviceType,
    'Station Name': inv.stationName,
    'Session Start Time': formatDateTime(inv.startTime),
    'Session End Time': formatDateTime(inv.endTime),
    'Original Duration (min)': inv.originalMinutes,
    'Extended Duration (min)': inv.extendedMinutes,
    'Total Gaming Duration (min)': inv.totalMinutes,
    'Original Amount': inv.originalAmount,
    'Extension Charges': inv.extensionCharges,
    Discounts: inv.discountAmount,
    Taxes: inv.taxAmount,
    Adjustments: inv.adjustmentTotal || 0,
    'Final Bill Amount': inv.finalAmount,
    'Amount Paid': inv.amountPaid,
    'Pending Amount': inv.pendingAmount,
    'Refunded Amount': inv.refundedAmount || 0,
    'Payment Method': inv.paymentMethod,
    'Payment Status': inv.paymentStatus,
    'Staff Member': inv.staffName,
    'Transaction Date': formatDateTime(inv.issuedAt)
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Billing History');
  XLSX.writeFile(workbook, `nxtgencafe-billing-history-${Date.now()}.xlsx`);
}

export function buildInvoiceShareText(invoice) {
  return [
    `Invoice: ${invoice.invoiceNumber}`,
    `Customer: ${invoice.customerName} (${invoice.customerMobile})`,
    `Station: ${invoice.stationName} [${invoice.deviceType}]`,
    `Duration: ${formatDuration(invoice.totalMinutes)} (Orig: ${formatDuration(invoice.originalMinutes)}, Ext: ${formatDuration(invoice.extendedMinutes)})`,
    `Original: ₹${invoice.originalAmount} | Extensions: ₹${invoice.extensionCharges}`,
    `Final Bill: ₹${invoice.finalAmount} | Paid: ₹${invoice.amountPaid} | Pending: ₹${invoice.pendingAmount}`,
    `Status: ${invoice.paymentStatus} (${invoice.paymentMethod})`
  ].join('\n');
}
