'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, PlusCircle, CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { ReceiptUpload } from '@/components/ui/receipt-upload';
import { formatDate, formatPaise, rupeesToPaise, toDateInputValue } from '@/lib/currency';
import type {
  Account,
  CustomerReceivableItem,
  TransactionPaymentMethod,
} from '@/types';

const STATUS_BADGE: Record<string, string> = {
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-700 border-amber-200',
  UNPAID: 'bg-red-50 text-red-700 border-red-200',
};

export default function ReceivablesPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();

  const [items, setItems] = useState<CustomerReceivableItem[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [search, setSearch] = useState('');
  const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Payment modal state
  const [selectedSale, setSelectedSale] =
    useState<CustomerReceivableItem | null>(null);
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentDate, setPaymentDate] = useState(toDateInputValue(null));
  const [paymentMethod, setPaymentMethod] =
    useState<TransactionPaymentMethod>('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const loading = loadedBranch !== activeBranch;

  const loadReceivables = useCallback(async () => {
    const q = new URLSearchParams();
    if (activeBranch && activeBranch !== 'all') q.set('branchId', activeBranch);
    if (search.trim()) q.set('search', search.trim());
    try {
      const [res, accs] = await Promise.all([
        apiFetch<CustomerReceivableItem[]>(
          `/finance/receivables?${q.toString()}`,
        ),
        apiFetch<Account[]>(
          `/accounts?isActive=true${
            activeBranch && activeBranch !== 'all'
              ? `&branchId=${activeBranch}`
              : ''
          }`,
        ),
      ]);
      setItems(res);
      setAccounts(accs);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load receivables',
      );
    } finally {
      setLoadedBranch(activeBranch);
    }
  }, [activeBranch, search]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    const q = new URLSearchParams();
    if (activeBranch && activeBranch !== 'all') q.set('branchId', activeBranch);
    if (search.trim()) q.set('search', search.trim());

    Promise.all([
      apiFetch<CustomerReceivableItem[]>(
        `/finance/receivables?${q.toString()}`,
      ),
      apiFetch<Account[]>(
        `/accounts?isActive=true${
          activeBranch && activeBranch !== 'all' ? `&branchId=${activeBranch}` : ''
        }`,
      ),
    ])
      .then(([res, accs]) => {
        if (!cancelled) {
          setItems(res);
          setAccounts(accs);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load receivables',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedBranch(activeBranch);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, activeBranch, search]);

  const openPaymentModal = (item: CustomerReceivableItem) => {
    setSelectedSale(item);
    setPaymentAmountInput(String(item.balanceDuePaise / 100));
    setDestinationAccountId(accounts[0]?._id ?? '');
    setPaymentDate(toDateInputValue(null));
    setReferenceNumber('');
    setPaymentNotes('');
    setReceiptUrl('');
    setError('');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSale || submittingPayment) return;
    setError('');
    setSuccess('');

    if (!destinationAccountId) {
      setError('Please select an account.');
      return;
    }
    const amountPaise = rupeesToPaise(paymentAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }
    if (amountPaise > selectedSale.balanceDuePaise) {
      setError(
        `Amount exceeds remaining due of ${formatPaise(
          selectedSale.balanceDuePaise,
        )}.`,
      );
      return;
    }

    setSubmittingPayment(true);
    try {
      await apiFetch('/transactions/sale-payment', {
        method: 'POST',
        body: JSON.stringify({
          saleId: selectedSale.saleId,
          destinationAccountId,
          amountPaise,
          paymentDate,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: paymentNotes.trim() || undefined,
          receiptUrl: receiptUrl.trim() || undefined,
        }),
      });

      setSuccess('Payment recorded successfully.');
      setSelectedSale(null);
      await loadReceivables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (authLoading) return null;

  const totalOutstanding = items.reduce(
    (sum, i) => sum + i.balanceDuePaise,
    0,
  );
  const totalReceived = items.reduce((sum, i) => sum + i.totalPaidPaise, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/finance"
              className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-neutral-900">
                Customer Receivables
              </h1>
              <p className="text-sm text-neutral-400">
                Track payments received and remaining balances on finalized sales
              </p>
            </div>
          </div>
          <div className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-100 rounded-lg px-3 py-2 flex gap-4">
            <span>
              Received:{' '}
              <strong className="text-neutral-900">
                {formatPaise(totalReceived)}
              </strong>
            </span>
            <span>
              Outstanding Due:{' '}
              <strong className="text-red-600">
                {formatPaise(totalOutstanding)}
              </strong>
            </span>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search buyer, vehicle, reg no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300"
          />
        </div>

        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">
                No finalized sales found
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-xs font-medium text-neutral-400">
                    <th className="px-4 py-3">Sale Date</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3 text-right">Sale Price</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance Due</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50 text-xs">
                  {items.map((item) => (
                    <tr
                      key={item.saleId}
                      className="hover:bg-neutral-50/60 transition-colors"
                    >
                      <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                        {formatDate(item.saleDate)}
                      </td>
                      <td className="px-4 py-3 font-medium text-neutral-900">
                        {item.buyerName}
                        {item.buyerPhone && (
                          <span className="block text-[11px] text-neutral-400 font-normal">
                            {item.buyerPhone}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium text-neutral-900 block">
                          {item.vehicle?.registrationNumber ?? '—'}
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          {item.vehicle?.make} {item.vehicle?.model}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                        {formatPaise(item.salePricePaise)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-medium whitespace-nowrap">
                        {formatPaise(item.totalPaidPaise)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                        <span
                          className={
                            item.balanceDuePaise > 0
                              ? 'text-red-600'
                              : 'text-neutral-400'
                          }
                        >
                          {formatPaise(item.balanceDuePaise)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-medium ${
                            STATUS_BADGE[item.paymentStatus]
                          }`}
                        >
                          {item.paymentStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.balanceDuePaise > 0 ? (
                          <button
                            onClick={() => openPaymentModal(item)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-900 text-white rounded text-xs font-medium hover:bg-neutral-800"
                          >
                            <PlusCircle className="w-3.5 h-3.5" /> Pay
                          </button>
                        ) : (
                          <span className="text-neutral-400 text-xs">
                            Complete
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Record Payment Modal */}
        {selectedSale && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleRecordPayment}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Record Customer Payment
              </h3>
              <p className="text-xs text-neutral-500">
                Sale to <strong>{selectedSale.buyerName}</strong> · Outstanding:{' '}
                <strong className="text-red-600">
                  {formatPaise(selectedSale.balanceDuePaise)}
                </strong>
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Receiving Account *
                </label>
                <select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select receiving account</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={paymentAmountInput}
                    onChange={(e) => setPaymentAmountInput(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as TransactionPaymentMethod,
                      )
                    }
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="UPI">UPI / GPay</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Reference / UTR No.
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UTR123456"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Part payment via IMPS"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <ReceiptUpload
                value={receiptUrl}
                onChange={setReceiptUrl}
                label="Transfer Screenshot / Receipt (Optional)"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedSale(null)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submittingPayment ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
