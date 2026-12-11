import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDownToLine, ArrowUpRight, ReceiptText, ShoppingBag } from 'lucide-react';
import { AuthenticatedPatient, CashlessPassRecord } from '../types/swiftcare';
import { formatINR } from '../utils/pricing';
import { useMotionPreferences } from './MotionPreferences';
import { CashlessInvoiceDocument } from './CashlessInvoiceDocument';

interface CheckoutHistoryScreenProps {
  records: CashlessPassRecord[];
  patient: AuthenticatedPatient;
  onBrowse: () => void;
}

export function CheckoutHistoryScreen({ records, patient, onBrowse }: CheckoutHistoryScreenProps) {
  const [openInvoiceId, setOpenInvoiceId] = useState<string | null>(records[0]?.id ?? null);
  const { enabled } = useMotionPreferences();
  const prefersReducedMotion = useReducedMotion();
  const motionActive = enabled && !prefersReducedMotion;
  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [records],
  );
  const totalSpent = records.reduce((sum, record) => sum + record.payableTotal, 0);
  const totalSaved = records.reduce((sum, record) => sum + record.savingsTotal, 0);

  return (
    <div data-app-chapter="05" className="space-y-5">
      <section className="sc-orders-hero rounded-2xl border border-hairline p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="sc-micro-label">SWIFTCARE / CARE HISTORY</p>
            <h1 className="mt-3 font-display text-4xl leading-none tracking-tight text-copy sm:text-5xl">
              Your care,<br /><em>clearly accounted.</em>
            </h1>
            <p className="mt-3 max-w-lg text-xs leading-relaxed text-muted">
              Previous cashless checkouts, price locks, and printable itemized invoices in one place.
            </p>
          </div>
          <div className="sc-orders-metrics grid grid-cols-3 gap-2 sm:min-w-[390px]">
            <div><span>CHECKOUTS</span><strong>{records.length}</strong></div>
            <div><span>TOTAL PAID</span><strong>{formatINR(totalSpent)}</strong></div>
            <div><span>TOTAL SAVED</span><strong>{formatINR(totalSaved)}</strong></div>
          </div>
        </div>
      </section>

      {sortedRecords.length === 0 ? (
        <section className="sc-orders-empty rounded-2xl border border-dashed border-hairline p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-hairline bg-raised text-electric">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-sm font-semibold text-copy">No checkouts yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted">
            Once you confirm a cashless pass, the checkout and its printable invoice will appear here.
          </p>
          <button type="button" onClick={onBrowse} className="mt-4 app-orders-browse inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold">
            Compare care prices <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </section>
      ) : (
        <section className="space-y-3" aria-label="Previous checkouts">
          {sortedRecords.map((record, index) => {
            const isOpen = openInvoiceId === record.id;
            const date = new Date(record.createdAt);
            const dateLabel = Number.isNaN(date.getTime())
              ? 'Date unavailable'
              : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            return (
              <motion.article
                key={record.id}
                className="sc-order-record overflow-hidden rounded-2xl border border-hairline bg-surface"
                initial={motionActive ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={motionActive ? { duration: 0.35, delay: Math.min(index * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] } : { duration: 0 }}
              >
                <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-electric">
                        <ReceiptText className="h-3.5 w-3.5" />{record.passCode}
                      </span>
                      <span className="sc-order-status">PASS CONFIRMED</span>
                    </div>
                    <p className="mt-1.5 truncate text-xs font-medium text-copy">{record.providerSummary}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted">
                      <span>{dateLabel}</span>
                      <span>{record.itemCount} care item{record.itemCount === 1 ? '' : 's'}</span>
                      <span>Rx {record.rxRef}</span>
                      {record.appliedCode && <span>Code {record.appliedCode}</span>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="font-mono text-lg font-semibold tabular-nums text-copy">{formatINR(record.payableTotal)}</p>
                      <p className="text-[10px] font-medium text-savings">Saved {formatINR(record.savingsTotal)}</p>
                    </div>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`invoice-${record.id}`}
                      onClick={() => setOpenInvoiceId(isOpen ? null : record.id)}
                      className="app-invoice-toggle inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-hairline bg-raised px-3 text-[11px] font-semibold text-copy"
                    >
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      {isOpen ? 'Hide invoice' : 'View invoice'}
                    </button>
                  </div>
                </div>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`invoice-${record.id}`}
                      initial={motionActive ? { opacity: 0, height: 0 } : false}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={motionActive ? { opacity: 0, height: 0 } : undefined}
                      transition={motionActive ? { duration: 0.28, ease: [0.16, 1, 0.3, 1] } : { duration: 0 }}
                      className="border-t border-hairline p-3 sm:p-4"
                    >
                      <CashlessInvoiceDocument record={record} patient={patient} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })}
        </section>
      )}
    </div>
  );
}
