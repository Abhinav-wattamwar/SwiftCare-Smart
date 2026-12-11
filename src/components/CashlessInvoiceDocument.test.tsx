import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CashlessInvoiceDocument } from './CashlessInvoiceDocument';
import { AuthenticatedPatient, CashlessPassRecord } from '../types/swiftcare';

const patient: AuthenticatedPatient = {
  id: 'patient-test',
  fullName: 'Asha Rao',
  email: 'asha@example.test',
  phone: '9000000000',
  abhaId: '',
  abhaAddress: '',
  abhaVerified: false,
  authProvider: 'email',
  city: 'Nagpur',
  neighborhood: 'Dharampeth',
  insurer: '',
  policyId: '',
  deductibleMet: 0,
  deductibleAnnualTarget: 0,
  rxId: 'RX-TEST-1',
  prescriber: '',
  clinic: '',
  rxDate: '2026-12-11',
};

const record: CashlessPassRecord = {
  id: 'pass-test',
  patientId: patient.id,
  passCode: 'PASS #SC-123',
  rxRef: patient.rxId,
  providerSummary: 'DavaIndia Sitabuldi',
  itemCount: 1,
  savingsTotal: 10,
  payableTotal: 40,
  paymentMethod: 'upi_autopay',
  createdAt: '2026-12-11T10:00:00.000Z',
  invoiceData: {
    patientName: patient.fullName,
    items: [{
      id: 'item-test',
      kind: 'medicine',
      title: 'Paracetamol 500 mg',
      subtitle: '10 tablet strip',
      providerName: 'DavaIndia Sitabuldi',
      neighborhood: 'Sitabuldi',
      quantity: 1,
      unitPrice: 40,
      retailPrice: 50,
      voucherDiscountPerUnit: 0,
    }],
    retailMrpTotal: 50,
    networkDiscountTotal: 10,
    digitalVoucherTotal: 0,
    promoCodeDiscount: 0,
    dispensingFee: 0,
    subtotalAfterDiscounts: 40,
    insurerCoveredPortion: 0,
    totalSavings: 10,
    savingsPercent: 20,
  },
};

test('invoice uses the colored SwiftCare paper layout and a print watermark', () => {
  const html = renderToStaticMarkup(createElement(CashlessInvoiceDocument, { record, patient }));

  assert.match(html, /sc-invoice-paper/);
  assert.match(html, /sc-invoice-watermark/);
  assert.match(html, /DavaIndia Sitabuldi/);
  assert.match(html, /Paracetamol 500 mg/);
});

test('legacy checkout invoices do not invent item lines', () => {
  const legacyRecord = { ...record, invoiceData: undefined };
  const html = renderToStaticMarkup(createElement(CashlessInvoiceDocument, { record: legacyRecord, patient }));

  assert.match(html, /checkout summary only/);
  assert.match(html, /Item, quantity, and store-level details are unavailable/);
  assert.doesNotMatch(html, /Care checkout summary/);
  assert.doesNotMatch(html, /<th scope="col">ITEM \/ SERVICE<\/th>/);
});
