'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  Building2,
  ArrowRightLeft,
  Receipt,
  Plus,
  Users,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { StatCard } from '@/components/dashboard/stat-card';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise, rupeesToPaise, toDateInputValue } from '@/lib/currency';
import type { FinanceOverviewResponse, TransactionPaymentMethod } from '@/types';

export default function FinancePage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();

  const [data, setData] = useState<FinanceOverviewResponse | null>(null);
  const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modals state
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferSourceId, setTransferSourceId] = useState('');
  const [transferDestId, setTransferDestId] = useState('');
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferDate, setTransferDate] = useState(toDateInputValue(null));
  const [transferNotes, setTransferNotes] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const loading = loadedBranch !== activeBranch;

  const loadOverview = useCallback(async () => {
    const query =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';
    try {
      const res = await apiFetch<FinanceOverviewResponse>(
        `/finance/overview${query}`,
      );
      setData(res);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load financial overview',
      );
    } finally {
      setLoadedBranch(activeBranch);
    }
  }, [activeBranch]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    const query =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';

    apiFetch<FinanceOverviewResponse>(`/finance/overview${query}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load financial overview',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedBranch(activeBranch);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, activeBranch]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingTransfer) return;
    setError('');
    setSuccess('');

    if (!transferSourceId || !transferDestId) {
      setError('Please select both source and destination accounts.');
      return;
    }
    if (transferSourceId === transferDestId) {
      setError('Source and destination accounts must be different.');
      return;
    }
    const amountPaise = rupeesToPaise(transferAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid transfer amount.');
      return;
    }

    const branchForTransfer =
      activeBranch && activeBranch !== 'all'
        ? activeBranch
        : data?.accounts.find((a) => a._id === transferSourceId)?.branchId?._id ??
          data?.accounts[0]?.branchId?._id;

    if (!branchForTransfer) {
      setError('Unable to identify branch for transfer.');
      return;
    }

    setSubmittingTransfer(true);
    try {
      await apiFetch('/transactions/internal-transfer', {
        method: 'POST',
        body: JSON.stringify({
          sourceAccountId: transferSourceId,
          destinationAccountId: transferDestId,
          branchId: branchForTransfer,
          amountPaise,
          transferDate,
          notes: transferNotes.trim() || undefined,
        }),
      });
      setSuccess('Internal transfer recorded successfully.');
      setShowTransferModal(false);
      setTransferAmountInput('');
      setTransferNotes('');
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to record transfer',
      );
    } finally {
      setSubmittingTransfer(false);
    }
  };

  if (authLoading) return null;

  const totalPartnerPayable =
    data?.partnerBalances.reduce(
      (sum, p) => sum + p.totalNetPayablePaise,
      0,
    ) ?? 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header & Sub-navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">
              Finance &amp; Accounts
            </h1>
            <p className="text-sm text-neutral-400">
              Actual cash, bank balances, customer receivables and partner ledgers
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowTransferModal(true)}
              className="inline-flex items-center gap-2 border border-neutral-200 bg-white text-neutral-700 px-3 py-2 rounded-lg text-xs font-medium hover:bg-neutral-50 transition-colors"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer (Cash ↔ Bank)
            </button>
            <Link
              href="/finance/receivables"
              className="inline-flex items-center gap-2 bg-neutral-900 text-white px-3 py-2 rounded-lg text-xs font-medium hover:bg-neutral-800 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5" /> Customer Receivables
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-neutral-100 pb-2 text-xs font-medium">
          <span className="px-3 py-1.5 rounded-md bg-neutral-900 text-white">
            Overview
          </span>
          <Link
            href="/finance/accounts"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Accounts
          </Link>
          <Link
            href="/finance/transactions"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Transactions
          </Link>
          <Link
            href="/finance/receivables"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Receivables
          </Link>
          <Link
            href="/partners"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Partner Ledgers
          </Link>
          <Link
            href="/company-fund"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Company Fund
          </Link>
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

        {/* Primary Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Total Cash"
            value={loading ? '—' : formatPaise(data?.totalCashPaise ?? 0)}
            note="Physical cash drawers"
          />
          <StatCard
            label="Total Bank / UPI"
            value={loading ? '—' : formatPaise(data?.totalBankPaise ?? 0)}
            note="Bank &amp; online balances"
          />
          <StatCard
            label="Customer Receivables"
            value={loading ? '—' : formatPaise(data?.totalReceivablesPaise ?? 0)}
            note="Outstanding on vehicle sales"
          />
          <StatCard
            label="Partner Payables"
            value={loading ? '—' : formatPaise(totalPartnerPayable)}
            note="Profit share + reimbursements"
          />
          <StatCard
            label="Company Fund"
            value={
              loading
                ? '—'
                : formatPaise(data?.companyFund?.balancePaise ?? 0)
            }
            note="Retained company profit"
          />
        </div>

        {/* Partner Quick Balances & Accounts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Partner Balances Card */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-neutral-500" /> Partner Balances
              </h2>
              <Link
                href="/partners"
                className="text-xs text-neutral-400 hover:text-neutral-700 font-medium"
              >
                View Full Ledgers →
              </Link>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !data || data.partnerBalances.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">
                No partners found.
              </p>
            ) : (
              <div className="divide-y divide-neutral-50 space-y-3">
                {data.partnerBalances.map((p) => (
                  <div key={p.userId} className="pt-3 first:pt-0 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-900">
                        {p.name}
                      </span>
                      <span className="text-xs font-semibold text-neutral-900">
                        Total Payable: {formatPaise(p.totalNetPayablePaise)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-neutral-50 rounded-lg p-2.5">
                      <div>
                        <span className="text-neutral-400 block">
                          Profit Payable
                        </span>
                        <span className="font-medium text-neutral-800">
                          {formatPaise(p.profitPayablePaise)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block">
                          Reimbursements
                        </span>
                        <span className="font-medium text-neutral-800">
                          {formatPaise(p.reimbursementsPayablePaise)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block">
                          Net Capital
                        </span>
                        <span className="font-medium text-neutral-800">
                          {formatPaise(p.netCapitalPaise)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Accounts Card */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-neutral-500" /> Business Accounts
              </h2>
              <Link
                href="/finance/accounts"
                className="text-xs text-neutral-400 hover:text-neutral-700 font-medium"
              >
                Manage Accounts →
              </Link>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !data || data.accounts.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">
                No accounts set up yet.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-50 text-xs">
                {data.accounts.map((acc) => (
                  <li
                    key={acc._id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">{acc.name}</p>
                      <p className="text-neutral-400 text-[11px]">
                        {acc.type} ·{' '}
                        {acc.branchId ? acc.branchId.name : 'Central'}
                        {acc.accountNumber ? ` · ${acc.accountNumber}` : ''}
                      </p>
                    </div>
                    <span className="font-semibold text-neutral-900">
                      {formatPaise(acc.currentBalance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">
              Recent Financial Movements
            </h2>
            <Link
              href="/finance/transactions"
              className="text-xs text-neutral-400 hover:text-neutral-700 font-medium"
            >
              View All Transactions →
            </Link>
          </div>

          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !data || data.recentTransactions.length === 0 ? (
            <p className="text-xs text-neutral-400 py-8 text-center">
              No transactions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-neutral-400">
                    <th className="py-2 pr-3">Tx Number</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3">Source / Dest</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.recentTransactions.map((tx) => (
                    <tr key={tx._id} className="hover:bg-neutral-50/60">
                      <td className="py-2.5 pr-3 font-mono font-medium text-neutral-900">
                        {tx.transactionNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600 whitespace-nowrap">
                        {formatDate(tx.transactionDate)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-700">
                          {tx.type.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-800 max-w-xs truncate">
                        {tx.description}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600 text-[11px]">
                        {tx.sourceAccountId?.name ?? '—'}{' '}
                        {tx.destinationAccountId
                          ? `→ ${tx.destinationAccountId.name}`
                          : ''}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-neutral-900 whitespace-nowrap">
                        {formatPaise(tx.amountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Internal Transfer Modal */}
        {showTransferModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleTransfer}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Record Internal Transfer
              </h3>
              <p className="text-xs text-neutral-500">
                Transfers between cash and bank accounts shift funds without any
                income or expense effect.
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Source Account (From) *
                </label>
                <select
                  value={transferSourceId}
                  onChange={(e) => setTransferSourceId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select source account</option>
                  {data?.accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({formatPaise(a.currentBalance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Destination Account (To) *
                </label>
                <select
                  value={transferDestId}
                  onChange={(e) => setTransferDestId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select destination account</option>
                  {data?.accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({formatPaise(a.currentBalance)})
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
                    placeholder="e.g. 25000"
                    value={transferAmountInput}
                    onChange={(e) => setTransferAmountInput(e.target.value)}
                    required
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Transfer Date *
                  </label>
                  <input
                    type="date"
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    required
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
                  placeholder="e.g. Bank cash deposit"
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTransfer}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submittingTransfer ? 'Recording...' : 'Record Transfer'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
