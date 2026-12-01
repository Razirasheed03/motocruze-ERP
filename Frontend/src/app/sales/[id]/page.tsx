'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise } from '@/lib/currency';
import type { SaleDetailResponse, SaleStatus, Vehicle } from '@/types';

const STATUS_BADGE: Record<SaleStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  FINALIZED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REVERSED: 'bg-neutral-100 text-neutral-500 border-neutral-200',
};

export default function SaleDetailPage() {
  const { loading: authLoading } = useRequireAuth();
  const params = useParams<{ id: string }>();
  const saleId = params?.id;

  const [detail, setDetail] = useState<SaleDetailResponse | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [showFinalizeConfirm, setShowFinalizeConfirm] = useState(false);
  const [showReverseModal, setShowReverseModal] = useState(false);
  const [reversalReason, setReversalReason] = useState('');

  const loading = loadedId !== saleId;

  const fetchDetail = useCallback(async () => {
    if (!saleId) return;
    try {
      const res = await apiFetch<SaleDetailResponse>(`/sales/${saleId}`);
      setDetail(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sale');
    } finally {
      setLoadedId(saleId);
    }
  }, [saleId]);

  useEffect(() => {
    if (authLoading || !saleId) return;
    let cancelled = false;
    apiFetch<SaleDetailResponse>(`/sales/${saleId}`)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load sale');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedId(saleId);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, saleId]);

  const handleFinalize = async () => {
    if (!saleId || actionLoading) return;
    setActionLoading(true);
    setError('');
    try {
      const updated = await apiFetch<SaleDetailResponse>(
        `/sales/${saleId}/finalize`,
        { method: 'POST' },
      );
      setDetail(updated);
      setShowFinalizeConfirm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to finalize sale');
      setShowFinalizeConfirm(false);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleId || actionLoading) return;
    if (!reversalReason.trim()) {
      setError('Reversal reason is required.');
      return;
    }
    setActionLoading(true);
    setError('');
    try {
      const updated = await apiFetch<SaleDetailResponse>(
        `/sales/${saleId}/reverse`,
        {
          method: 'POST',
          body: JSON.stringify({ reversalReason: reversalReason.trim() }),
        },
      );
      setDetail(updated);
      setShowReverseModal(false);
      setReversalReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reverse sale');
    } finally {
      setActionLoading(false);
    }
  };

  if (authLoading) return null;

  const sale = detail?.sale;
  const vehicle = sale?.vehicleId as Vehicle | undefined;
  const purchase = detail?.purchase;
  const eligibleExpenses = detail?.eligibleExpenses ?? [];
  const postSaleExpenses = detail?.postSaleExpenses ?? [];
  const allocations = detail?.allocations ?? [];
  const applicableRule = detail?.applicableRule;

  const eligibleExpensesTotal = eligibleExpenses.reduce(
    (sum, e) => sum + e.amount,
    0,
  );
  const previewPurchasePrice = purchase?.purchasePrice ?? 0;
  const previewInvestment = previewPurchasePrice + eligibleExpensesTotal;
  const previewProfit = sale ? sale.salePrice - previewInvestment : 0;

  return (
    <AppShell>
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/sales"
              className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-neutral-900">
                  {vehicle
                    ? `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber})`
                    : 'Sale Details'}
                </h1>
                {sale && (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_BADGE[sale.status]}`}
                  >
                    {sale.status}
                  </span>
                )}
              </div>
              {sale && (
                <p className="text-sm text-neutral-400">
                  {sale.branchId?.name} · Sale Date {formatDate(sale.saleDate)}
                </p>
              )}
            </div>
          </div>

          {sale && (
            <div className="flex items-center gap-2">
              {sale.status === 'DRAFT' && (
                <button
                  onClick={() => setShowFinalizeConfirm(true)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" /> Finalize Sale
                </button>
              )}
              {sale.status === 'FINALIZED' && (
                <button
                  onClick={() => setShowReverseModal(true)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" /> Reverse Sale
                </button>
              )}
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
          </div>
        ) : !sale ? (
          <div className="bg-white border border-neutral-100 rounded-xl p-8 text-center">
            <p className="text-sm text-neutral-500">Sale not found.</p>
            <button
              onClick={fetchDetail}
              className="mt-3 text-xs text-neutral-700 underline"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {sale.snapshot?.profitOutcome === 'LOSS_REVIEW_REQUIRED' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-sm text-red-800">
                  <p className="font-semibold">Loss Review Required</p>
                  <p className="text-xs mt-0.5">
                    This vehicle sold at a loss of{' '}
                    {formatPaise(Math.abs(sale.snapshot.profitPaise))}. No
                    automatic partner profit allocations were generated.
                  </p>
                </div>
              </div>
            )}

            {/* Financial Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-neutral-100 rounded-xl p-4">
                <span className="text-xs text-neutral-400 block">
                  Purchase Price
                </span>
                <span className="text-base font-semibold text-neutral-900 mt-1 block">
                  {formatPaise(
                    sale.snapshot?.purchasePricePaise ?? previewPurchasePrice,
                  )}
                </span>
              </div>
              <div className="bg-white border border-neutral-100 rounded-xl p-4">
                <span className="text-xs text-neutral-400 block">
                  Eligible Expenses
                </span>
                <span className="text-base font-semibold text-neutral-900 mt-1 block">
                  {formatPaise(
                    sale.snapshot?.totalExpensesPaise ?? eligibleExpensesTotal,
                  )}
                </span>
              </div>
              <div className="bg-white border border-neutral-100 rounded-xl p-4">
                <span className="text-xs text-neutral-400 block">
                  Sale Price
                </span>
                <span className="text-base font-semibold text-neutral-900 mt-1 block">
                  {formatPaise(sale.salePrice)}
                </span>
              </div>
              <div className="bg-white border border-neutral-100 rounded-xl p-4">
                <span className="text-xs text-neutral-400 block">
                  {sale.snapshot ? 'Realized Profit / Loss' : 'Estimated Profit'}
                </span>
                {(() => {
                  const p = sale.snapshot?.profitPaise ?? previewProfit;
                  return (
                    <span
                      className={`text-base font-semibold mt-1 block ${
                        p > 0
                          ? 'text-emerald-600'
                          : p < 0
                          ? 'text-red-600'
                          : 'text-neutral-700'
                      }`}
                    >
                      {p > 0 ? `+${formatPaise(p)}` : formatPaise(p)}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Sale & Buyer Info */}
            <div className="bg-white border border-neutral-100 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <h2 className="font-semibold text-neutral-900 mb-3">
                  Buyer &amp; Sale Details
                </h2>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Buyer Name</dt>
                    <dd className="font-medium text-neutral-900">
                      {sale.buyerName}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Buyer Phone</dt>
                    <dd className="text-neutral-700">
                      {sale.buyerPhone || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Buyer Address</dt>
                    <dd className="text-neutral-700">
                      {sale.buyerAddress || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Payment Notes</dt>
                    <dd className="text-neutral-700">
                      {sale.paymentNotes || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Notes</dt>
                    <dd className="text-neutral-700">{sale.notes || '—'}</dd>
                  </div>
                </dl>
              </div>

              <div>
                <h2 className="font-semibold text-neutral-900 mb-3">
                  Vehicle &amp; Lifecycle
                </h2>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Vehicle</dt>
                    <dd>
                      {vehicle ? (
                        <Link
                          href={`/vehicles/${vehicle._id}`}
                          className="font-medium text-neutral-900 hover:underline"
                        >
                          {vehicle.registrationNumber} · {vehicle.make}{' '}
                          {vehicle.model}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Total Investment</dt>
                    <dd className="font-medium text-neutral-900">
                      {formatPaise(
                        sale.snapshot?.totalInvestmentPaise ?? previewInvestment,
                      )}
                    </dd>
                  </div>
                  {sale.finalizedAt && (
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Finalized</dt>
                      <dd className="text-neutral-700">
                        {formatDate(sale.finalizedAt)} by{' '}
                        {sale.finalizedBy?.name ?? '—'}
                      </dd>
                    </div>
                  )}
                  {sale.reversedAt && (
                    <>
                      <div className="flex justify-between">
                        <dt className="text-neutral-400">Reversed</dt>
                        <dd className="text-red-600">
                          {formatDate(sale.reversedAt)} by{' '}
                          {sale.reversedBy?.name ?? '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-neutral-400">Reversal Reason</dt>
                        <dd className="text-red-600">{sale.reversalReason}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </div>

            {/* Profit Allocations */}
            <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-900">
                  Profit Sharing Allocations
                </h2>
                {sale.status === 'DRAFT' && applicableRule && (
                  <span className="text-xs text-neutral-400">
                    Rule preview ({applicableRule.raziPercentage}/
                    {applicableRule.nadeemPercentage}/
                    {applicableRule.companyPercentage})
                  </span>
                )}
              </div>

              {sale.status === 'DRAFT' ? (
                applicableRule ? (
                  previewProfit > 0 ? (
                    <p className="text-xs text-neutral-500">
                      On finalization,{' '}
                      <strong>{formatPaise(previewProfit)}</strong> will be
                      allocated using the active rule (Razi{' '}
                      {applicableRule.raziPercentage}%, Nadeem{' '}
                      {applicableRule.nadeemPercentage}%, Company{' '}
                      {applicableRule.companyPercentage}%).
                    </p>
                  ) : (
                    <p className="text-xs text-neutral-500">
                      Estimated profit is not positive; no profit allocations
                      will be created.
                    </p>
                  )
                ) : (
                  <p className="text-xs text-amber-600">
                    No active profit-sharing rule configured for this branch on{' '}
                    {formatDate(sale.saleDate)}. Configure one in{' '}
                    <Link href="/settings" className="underline font-medium">
                      Settings
                    </Link>{' '}
                    before finalizing if this sale has positive profit.
                  </p>
                )
              ) : allocations.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No profit allocations recorded for this sale.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-neutral-100 text-left text-neutral-400">
                        <th className="py-2 pr-4">Recipient</th>
                        <th className="py-2 pr-4 text-right">Share %</th>
                        <th className="py-2 pr-4 text-right">Amount</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-50">
                      {allocations.map((a) => (
                        <tr key={a._id}>
                          <td className="py-2.5 pr-4 font-medium text-neutral-900">
                            {a.recipientType}
                          </td>
                          <td className="py-2.5 pr-4 text-right text-neutral-600">
                            {a.percentage}%
                          </td>
                          <td className="py-2.5 pr-4 text-right font-semibold text-neutral-900">
                            {formatPaise(a.amountPaise)}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border text-[11px] ${
                                a.status === 'REVERSED'
                                  ? 'bg-neutral-100 text-neutral-500 border-neutral-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Eligible Vehicle Expenses */}
            <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-neutral-900">
                Eligible Vehicle Expenses (on or before{' '}
                {formatDate(sale.saleDate)})
              </h2>
              {eligibleExpenses.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No vehicle-specific expenses recorded up to sale date.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-neutral-100 text-left text-neutral-400">
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Category</th>
                        <th className="py-2 pr-4">Description</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-50">
                      {eligibleExpenses.map((exp) => (
                        <tr key={exp._id}>
                          <td className="py-2 pr-4 text-neutral-600">
                            {formatDate(exp.expenseDate)}
                          </td>
                          <td className="py-2 pr-4 text-neutral-700">
                            {exp.category}
                          </td>
                          <td className="py-2 pr-4 text-neutral-800">
                            {exp.description}
                          </td>
                          <td className="py-2 text-right font-medium text-neutral-900">
                            {formatPaise(exp.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {postSaleExpenses.length > 0 && (
                <p className="text-xs text-neutral-400 pt-2 border-t border-neutral-100">
                  Note: {postSaleExpenses.length} expense(s) dated after{' '}
                  {formatDate(sale.saleDate)} are excluded from profit
                  calculation.
                </p>
              )}
            </div>
          </>
        )}

        {/* Finalize Confirm Modal */}
        {showFinalizeConfirm && sale && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
              <h3 className="text-base font-semibold text-neutral-900">
                Finalize Sale?
              </h3>
              <p className="text-sm text-neutral-600">
                Finalizing will lock the vehicle status as <strong>SOLD</strong>
                , freeze the profit snapshot (
                <strong>{formatPaise(previewProfit)}</strong>), and create
                profit-sharing allocations.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowFinalizeConfirm(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleFinalize}
                  disabled={actionLoading}
                  className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                >
                  {actionLoading ? 'Finalizing...' : 'Confirm Finalize'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reverse Modal */}
        {showReverseModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleReverse}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Reverse Finalized Sale
              </h3>
              <p className="text-xs text-neutral-500">
                Reversing marks the sale and its profit allocations as REVERSED
                and restores the vehicle to AVAILABLE.
              </p>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Reversal Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="Explain why this sale is being reversed..."
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReverseModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  {actionLoading ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
