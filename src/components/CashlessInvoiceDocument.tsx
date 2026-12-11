import { FileText, Printer, ShieldCheck } from 'lucide-react';
import { AuthenticatedPatient, CashlessPassRecord } from '../types/swiftcare';
import { formatINR } from '../utils/pricing';

interface CashlessInvoiceDocumentProps {
  record: CashlessPassRecord;
  patient: AuthenticatedPatient;
}

function formatInvoiceDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaymentLabel(method: CashlessPassRecord['paymentMethod']) {
  switch (method) {
    case 'card': return 'Credit / debit card';
    case 'opd_wallet': return 'ABDM / OPD health wallet';
    case 'cashless_counter': return 'Cashless counter';
    default: return 'UPI instant autopay';
  }
}

export function CashlessInvoiceDocument({ record, patient }: CashlessInvoiceDocumentProps) {
  const invoice = record.invoiceData;
  const items = invoice?.items ?? [];
  const lockedSubtotal = items.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
  const historicalSummaryOnly = !invoice?.items?.length;

  return (
    <section className="invoice-print-sheet sc-invoice-sheet sc-invoice-paper relative isolate overflow-hidden rounded-2xl border p-0 text-left">
      <span className="sc-invoice-watermark" aria-hidden="true">SWIFTCARE</span>
      <div className="relative z-[1]">
        <header className="sc-invoice-header flex flex-wrap items-center justify-between gap-4 rounded-t-[inherit] px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-center gap-3">
            <span className="sc-invoice-mark"><FileText className="h-4 w-4" /></span>
            <div>
              <p className="sc-invoice-wordmark">SWIFTCARE</p>
              <p className="sc-invoice-tagline">CARE COSTS, MADE CLEAR</p>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="text-right">
              <p className="sc-invoice-label sc-invoice-header-label">CHECKOUT / PRICE SNAPSHOT</p>
              <h2 className="sc-invoice-title">Invoice</h2>
            </div>
            <button
              type="button"
              className="invoice-print-action no-print inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold transition-colors"
              onClick={() => window.print()}
              aria-label={`Print invoice ${record.passCode} or save it as PDF`}
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </div>
        </header>

        <div className="sc-invoice-details grid grid-cols-1 gap-x-8 gap-y-4 border-b px-5 py-4 sm:grid-cols-2 sm:px-7">
          <div className="space-y-1">
            <p className="sc-invoice-label">BILL TO</p>
            <p className="sc-invoice-detail-strong">{invoice?.patientName || patient.fullName}</p>
            <p className="sc-invoice-detail-muted">{[patient.neighborhood, patient.city].filter(Boolean).join(', ')}</p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="sc-invoice-label">INVOICE REFERENCE</p>
            <p className="sc-invoice-reference">{record.passCode}</p>
            <p className="sc-invoice-detail-muted">Order date · {formatInvoiceDate(record.createdAt)}</p>
            <p className="sc-invoice-detail-muted">Payment · {getPaymentLabel(record.paymentMethod)}</p>
            <p className="sc-invoice-detail-muted">Rx reference · {record.rxRef}</p>
          </div>
          <div className="space-y-1">
            <p className="sc-invoice-label">ISSUED BY</p>
            <p className="sc-invoice-detail-strong">SwiftCare</p>
            <p className="sc-invoice-detail-muted">Healthcare checkout price snapshot</p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="sc-invoice-label">FULFILMENT PARTNER{record.providerSummary.includes(' + ') ? 'S' : ''}</p>
            <p className="sc-invoice-detail-strong">{record.providerSummary}</p>
            {record.labMode && (
              <p className="sc-invoice-detail-muted">{record.labMode === 'home_collection' ? 'Home sample collection' : 'Lab walk-in'}</p>
            )}
            {record.appliedCode && <p className="sc-invoice-detail-muted">Code applied · {record.appliedCode}</p>}
          </div>
        </div>

        {historicalSummaryOnly && (
          <p className="sc-invoice-legacy mx-5 mt-4 rounded-lg border px-3 py-2 text-[10px] leading-relaxed sm:mx-7">
            This earlier pass contains a checkout summary only. Item details were not stored when it was created.
          </p>
        )}

        {items.length > 0 ? (
          <div className="sc-invoice-table-wrap mx-5 mt-4 overflow-x-auto sm:mx-7">
            <table className="sc-invoice-table w-full min-w-[540px] text-left text-[10px]">
              <caption className="sr-only">Invoice items for cashless pass {record.passCode}</caption>
              <thead>
                <tr>
                  <th scope="col">ITEM / SERVICE</th>
                  <th scope="col">STORE / LAB</th>
                  <th scope="col" className="text-right">QTY</th>
                  <th scope="col" className="text-right">RATE</th>
                  <th scope="col" className="text-right">AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="sc-invoice-item-title">{item.title}</span>
                      <span className="sc-invoice-item-subtitle">{item.subtitle}</span>
                      <span className="sc-invoice-item-type">{item.kind === 'medicine' ? 'MEDICINE' : 'DIAGNOSTIC'}</span>
                    </td>
                    <td>
                      <span className="sc-invoice-provider">{item.providerName}</span>
                      {item.neighborhood && <span className="sc-invoice-item-subtitle">{item.neighborhood}</span>}
                    </td>
                    <td className="text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="text-right font-mono tabular-nums">{formatINR(item.unitPrice)}</td>
                    <td className="text-right font-mono font-semibold tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sc-invoice-summary-note mx-5 mt-4 rounded-lg border border-dashed px-4 py-5 text-center text-[10px] sm:mx-7">
            Item, quantity, and store-level details are unavailable for this earlier checkout.
          </p>
        )}

        <div className="sc-invoice-summary mx-5 mt-4 flex flex-col gap-5 border-t pt-4 sm:mx-7 sm:flex-row sm:justify-between">
          <p className="sc-invoice-summary-note max-w-xs text-[10px] leading-relaxed">
            A clear record of the items selected and the pharmacy or lab chosen for this checkout.
          </p>
          <dl className="sc-invoice-totals w-full space-y-1 text-[10px] sm:max-w-[285px]">
            {invoice ? (
              <>
                <div><dt>Retail MRP</dt><dd>{formatINR(invoice.retailMrpTotal)}</dd></div>
                <div><dt>Network savings</dt><dd>−{formatINR(invoice.networkDiscountTotal)}</dd></div>
                <div><dt>Digital vouchers</dt><dd>−{formatINR(invoice.digitalVoucherTotal)}</dd></div>
                <div><dt>Locked price subtotal</dt><dd>{formatINR(lockedSubtotal)}</dd></div>
                {invoice.promoCodeDiscount > 0 && <div><dt>Promo discount</dt><dd>−{formatINR(invoice.promoCodeDiscount)}</dd></div>}
                {invoice.dispensingFee > 0 && <div><dt>Dispensing fee</dt><dd>{formatINR(invoice.dispensingFee)}</dd></div>}
                {invoice.insurerCoveredPortion > 0 && <div><dt>Insurance contribution</dt><dd>−{formatINR(invoice.insurerCoveredPortion)}</dd></div>}
              </>
            ) : (
              <div><dt>Saved vs. retail</dt><dd>{formatINR(record.savingsTotal)}</dd></div>
            )}
            <div className="sc-invoice-payable"><dt>Total paid</dt><dd>{formatINR(record.payableTotal)}</dd></div>
            <div className="sc-invoice-savings"><dt>You saved</dt><dd><ShieldCheck className="h-3 w-3" />{formatINR(record.savingsTotal)}</dd></div>
          </dl>
        </div>

        <footer className="sc-invoice-footer mt-5 border-t px-5 py-3 text-[9px] leading-relaxed sm:px-7">
          SwiftCare checkout price snapshot. Any provider tax invoice or receipt is issued by the selected pharmacy or laboratory.
        </footer>
      </div>
    </section>
  );
}
