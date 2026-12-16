import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMonthLong } from './dates.js';
import { accountDelta } from '../offline/bundleMath.js';

function formatInrPlain(n) {
  const x = Number(n);
  if (Number.isNaN(x)) return '—';
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(x);
}

function txTitle(tx) {
  if (tx.type === 'transfer') {
    return (tx.note && tx.note.trim()) || tx.category || 'Transfer';
  }
  if (tx.type === 'balance_update') {
    return (tx.note && tx.note.trim()) || 'Balance update';
  }
  return (tx.note && tx.note.trim()) || tx.category || 'Transaction';
}

function amountCell(tx) {
  const t = tx.type;
  const raw = Number(tx.amount);
  if (t === 'credit_expense') return `- ${formatInrPlain(Math.abs(raw))}`;
  if (t === 'credit_payment') return formatInrPlain(Math.abs(raw));
  if (t === 'expense') return `- ${formatInrPlain(Math.abs(raw))}`;
  if (t === 'income') return `+ ${formatInrPlain(Math.abs(raw))}`;
  if (t === 'balance_update') {
    const d = Number(tx.amount);
    const sign = d >= 0 ? '+' : '-';
    return `${sign} ${formatInrPlain(Math.abs(d))}`;
  }
  if (t === 'transfer') return formatInrPlain(Math.abs(raw));
  return formatInrPlain(raw);
}

function typeLabel(tx) {
  const t = tx.type;
  if (t === 'balance_update') return 'Balance';
  if (t === 'transfer') return 'Transfer';
  if (t === 'credit_expense') return 'Card spend';
  if (t === 'credit_payment') return 'Card paid';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function formatShortDate(iso) {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
      new Date(iso),
    );
  } catch {
    return String(iso).slice(0, 10);
  }
}

// Each transfer records only the source account's running balance. Continue
// applying later entries on both sides, even when the destination has no row.
export function statementAccounts(bundle, accounts, openings = {}) {
  const rows = new Map(
    accounts
      .filter((a) => !bundle.accountId || String(a._id) === String(bundle.accountId))
      .map((a) => {
        const id = String(a._id);
        const opening = bundle.accountId ? bundle.openingBalance : openings[id];
        return [id, { account: a, opening: opening == null ? null : Number(opening), change: 0 }];
      }),
  );
  for (const tx of orderedTransactions(bundle)) {
    for (const id of new Set(
      [tx.accountId, tx.fromAccountId, tx.toAccountId].filter(Boolean).map(String),
    )) {
      const row = rows.get(id);
      if (!row) continue;
      row.change += accountDelta(tx, id);
      if (
        row.opening == null &&
        String(tx.runningBalanceAccountId) === id &&
        tx.accountRunningBalance != null &&
        !tx.pendingSync
      ) {
        row.opening = Number(tx.accountRunningBalance) - row.change;
      }
    }
  }
  return Array.from(rows.values(), (row) => ({
    ...row,
    closing: row.opening == null ? null : row.opening + row.change,
  }));
}

function orderedTransactions(bundle) {
  return [...(bundle.transactions || [])].sort(
    (a, b) => new Date(a.date) - new Date(b.date) || String(a._id).localeCompare(String(b._id)),
  );
}

/**
 * @param {object} opts
 * @param {string} opts.month YYYY-MM
 * @param {object} opts.bundle API GET /transactions response
 * @param {string} [opts.userName]
 * @param {string} [opts.userEmail]
 * @param {string} [opts.scopeLabel] e.g. "All accounts" or account name
 */
export function buildMonthStatementPdf(opts) {
  const { month, bundle, userName, userEmail, scopeLabel, accounts = [] } = opts;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  const period = formatMonthLong(new Date(`${month}-01T12:00:00`));

  doc.setFillColor(20, 58, 148);
  doc.rect(0, 0, pageW, 36, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('Spendly', 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('MONTHLY STATEMENT', 14, 25);
  doc.setFontSize(10);
  doc.text(period, pageW - 14, 16, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  let y = 46;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Prepared for', 14, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  const userLines = doc.splitTextToSize(
    [userName || 'User', userEmail].filter(Boolean).join(' · '),
    pageW - 28,
  );
  doc.text(userLines, 14, y);
  y += 7 * userLines.length;
  if (scopeLabel) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const scopeLines = doc.splitTextToSize(scopeLabel, pageW - 28);
    doc.text(scopeLines, 14, y);
    y += 6 * scopeLines.length;
  }
  doc.setTextColor(15, 23, 42);

  const txs = orderedTransactions(bundle);
  const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const expense = txs
    .filter((t) => ['expense', 'credit_expense'].includes(t.type))
    .reduce((s, t) => s + Number(t.amount), 0);
  const opening = Number(bundle.openingBalance) || 0;
  const closing = Number(txs.at(-1)?.runningBalance ?? bundle.closingBalance ?? opening);
  const selected = Boolean(bundle.accountId);
  const summaryNet = closing - opening;

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageW - 28, 32, 3, 3, 'FD');

  const boxY = y + 8;
  const colW = (pageW - 28) / 5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(100, 116, 139);
  doc.text('OPENING', 14 + colW * 0.5, boxY, { align: 'center' });
  doc.text('INCOME', 14 + colW * 1.5, boxY, { align: 'center' });
  doc.text('EXPENSES', 14 + colW * 2.5, boxY, { align: 'center' });
  doc.text('CHANGE', 14 + colW * 3.5, boxY, { align: 'center' });
  doc.text('CLOSING', 14 + colW * 4.5, boxY, { align: 'center' });

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formatInrPlain(opening), 14 + colW * 0.5, boxY + 7, { align: 'center' });
  doc.text(formatInrPlain(income), 14 + colW * 1.5, boxY + 7, { align: 'center' });
  doc.text(formatInrPlain(expense), 14 + colW * 2.5, boxY + 7, { align: 'center' });
  doc.text(formatInrPlain(summaryNet), 14 + colW * 3.5, boxY + 7, { align: 'center' });
  doc.text(formatInrPlain(closing), 14 + colW * 4.5, boxY + 7, { align: 'center' });

  if (
    !selected &&
    bundle.closingCashAndBank != null &&
    bundle.closingCardDues != null &&
    Math.abs(bundle.closingCashAndBank - bundle.closingCardDues - closing) < 0.005
  ) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(20, 58, 148);
    doc.text(
      'Cash and bank ' +
        formatInrPlain(bundle.closingCashAndBank) +
        '   -   Card dues ' +
        formatInrPlain(bundle.closingCardDues) +
        '   =   Net worth ' +
        formatInrPlain(closing),
      pageW / 2,
      y + 25,
      { align: 'center' },
    );
  }
  y += 42;
  const accountList = statementAccounts(bundle, accounts, opts.openings);
  const names = Object.fromEntries(accounts.map((a) => [a._id, a.name]));
  if (accountList.length) {
    const rows = accountList.map(({ account: a, opening: start, change: activity, closing: end }) => {
      const kind = {
        credit: 'Credit card dues',
        cash: 'Cash',
        online: 'Savings / bank',
        card: 'Bank / debit card',
      };
      return [
        a.name || 'Account',
        kind[a.type] || 'Account',
        start == null ? 'N/A' : formatInrPlain(start),
        (activity >= 0 ? '+ ' : '- ') + formatInrPlain(Math.abs(activity)),
        end == null ? 'N/A' : formatInrPlain(end),
      ];
    });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 58, 148);
    doc.text('Accounts at a glance', 14, y);
    y += 5;
    autoTable(doc, {
      startY: y,
      head: [['Account', 'Kind', 'Opening', 'Change', 'Closing']],
      body: rows,
      styles: { fontSize: 8, cellPadding: 2.5, textColor: [51, 65, 85] },
      headStyles: { fillColor: [20, 58, 148], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      margin: { left: 14, right: 14, top: 20, bottom: 18 },
      columnStyles: {
        0: { cellWidth: 41 },
        1: { cellWidth: 40 },
        2: { halign: 'right', cellWidth: 29 },
        3: { halign: 'right', cellWidth: 29 },
        4: { halign: 'right', cellWidth: 43 },
      },
    });
    y = doc.lastAutoTable.finalY + 7;
    const notes = [
      'Cash is money held outside a bank. Savings / bank is the balance in your bank account.',
      'Credit card dues are amounts owed. They reduce net worth even when cash has not left your bank.',
      'A transfer moves money between accounts. A card payment reduces both bank cash and card dues.',
      ...(rows.some((r) => r[2] === 'N/A')
        ? ['N/A means the account balance for this period was unavailable.']
        : []),
      selected
        ? 'Change includes transfers and payments. Credit card balances show the amount owed.'
        : 'Net worth = cash and bank balances minus credit card dues. Expenses include card purchases.',
    ];
    const noteH = 7 + 5 * notes.length;
    if (y + noteH > doc.internal.pageSize.getHeight() - 18) {
      doc.addPage();
      y = 23;
    }
    doc.setFillColor(239, 246, 255);
    doc.roundedRect(14, y, pageW - 28, noteH, 2, 2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    notes.forEach((note, i) => doc.text(note, 18, y + 6 + i * 5));
    y += noteH + 8;
  }
  if (y + 16 > doc.internal.pageSize.getHeight() - 18) {
    doc.addPage();
    y = 23;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 58, 148);
  doc.text('Transaction history', 14, y);
  y += 6;

  const body = txs.map((tx) => [
    formatShortDate(tx.date),
    [
      txTitle(tx),
      tx.fromAccountId
        ? [names[tx.fromAccountId], names[tx.toAccountId]].filter(Boolean).join(' to ')
        : names[tx.accountId],
    ]
      .filter(Boolean)
      .join(' · '),
    typeLabel(tx),
    amountCell(tx),
    tx.runningBalance != null && !Number.isNaN(Number(tx.runningBalance))
      ? formatInrPlain(tx.runningBalance)
      : '—',
  ]);

  if (body.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('No transactions in this month.', 14, y);
  } else {
    autoTable(doc, {
      startY: y,
      head: [['Date', 'Details', 'Type', 'Amount (INR)', selected ? 'Balance' : 'Net worth']],
      body,
      styles: { fontSize: 8, cellPadding: 2, textColor: [51, 65, 85] },
      headStyles: {
        fillColor: [20, 58, 148],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 3) {
          const text = data.cell.text[0] || '';
          if (text.startsWith('+')) {
            data.cell.styles.textColor = [16, 185, 129]; // emerald-500
          } else if (text.startsWith('-')) {
            data.cell.styles.textColor = [239, 68, 68]; // red-500
          }
        }
      },
      columnStyles: {
        0: { cellWidth: 31 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 24 },
        3: { halign: 'right', cellWidth: 31 },
        4: { halign: 'right', cellWidth: 28 },
      },
      rowPageBreak: 'avoid',
      tableLineColor: [226, 232, 240],
      tableLineWidth: 0.1,
      margin: { left: 14, right: 14, top: 20, bottom: 18 },
      showHead: 'everyPage',
    });
  }

  const pageH = doc.internal.pageSize.getHeight();
  const pageCount = doc.internal.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${pageCount} · Spendly · amounts in INR`, pageW / 2, pageH - 6, {
      align: 'center',
    });
  }

  return doc;
}

export function downloadMonthStatementPdf(opts) {
  const doc = buildMonthStatementPdf(opts);
  const safeMonth = opts.month.replace(/[^\d-]/g, '');
  doc.save(`Spendly-statement-${safeMonth}.pdf`);
}
