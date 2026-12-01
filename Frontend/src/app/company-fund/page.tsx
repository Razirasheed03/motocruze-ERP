'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  Minus,
  ArrowRight,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { StatCard } from '@/components/dashboard/stat-card';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise, rupeesToPaise, toDateInputValue } from '@/lib/currency';
import type {
  Account,
  CompanyFundLedgerResponse,
  TransactionPaymentMethod,
} from '@/types';

export default function CompanyFundPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();

  const [data, setData] = useState<CompanyFundLedgerResponse | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'ADDITION' | 'WITHDRAWAL'>('ADDITION');
  const [modalAccountId, setModalAccountId] = useState('');
  const [modalAmountInput, setModalAmountInput] = useState('');
  const [modalDate, setModalDate] = useState(toDateInputValue(null));
  const [modalDescription, setModalDescription] = useState('');
  const [modalMethod, setModalMethod] =
    useState<TransactionPaymentMethod>('BANK_TRANSFER');
  const [modalRef, setModalRef] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loading = loadedBranch !== activeBranch;

  const loadData = useCallback(async () => {
    const branchQuery =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';
    try {
      const [fundRes, accsRes] = await Promise.all([
        apiFetch<CompanyFundLedgerResponse>(
          `/finance/company-fund${branchQuery}`,
        ),
        apiFetch<Account[]>(
          `/accounts?isActive=true${
            activeBranch && activeBranch !== 'all'
              ? `&branchId=${activeBranch}`
              : ''
          }`,
        ),
      ]);
      setData(fundRes);
      setAccounts(accsRes);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load company fund data',
      );
    } finally {
      setLoadedBranch(activeBranch);
    }
  }, [activeBranch]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    const branchQuery =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';

    Promise.all([
      apiFetch<CompanyFundLedgerResponse>(
        `/finance/company-fund${branchQuery}`,
      ),
      apiFetch<Account[]>(
        `/accounts?isActive=true${
          activeBranch && activeBranch !== 'all'
            ? `&branchId=${activeBranch}`
            : ''
        }`,
      ),
    ])
      .then(([fundRes, accsRes]) => {
        if (!cancelled) {
          setData(fundRes);
          setAccounts(accsRes);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load company fund data',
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

  const openModal = (type: 'ADDITION' | 'WITHDRAWAL') => {
    setModalType(type);
    setModalAccountId(accounts[0]?._id ?? '');
    setModalAmountInput('');
    setModalDate(toDateInputValue(null));
    setModalDescription('');
    setModalMethod('BANK_TRANSFER');
    setModalRef('');
    setModalNotes('');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccess('');

    const amountPaise = rupeesToPaise(modalAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid amount.');
      return;
    }
    if (!modalDescription.trim()) {
      setError('Description is required.');
      return;
    }

    const branchId =
      activeBranch && activeBranch !== 'all'
        ? activeBranch
        : accounts.find((a) => a._id === modalAccountId)?.branchId?._id ??
          accounts[0]?.branchId?._id;

    if (!branchId) {
      setError('Unable to identify branch.');
      return;
    }

    const endpoint =
      modalType === 'ADDITION'
        ? '/transactions/company-fund-addition'
        : '/transactions/company-fund-withdrawal';

    setSubmitting(true);
    try {
      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          branchId,
          accountId: modalAccountId || undefined,
          amountPaise,
          transactionDate: modalDate,
          description: modalDescription.trim(),
          paymentMethod: modalMethod,
          referenceNumber: modalRef.trim() || undefined,
          notes: modalNotes.trim() || undefined,
        }),
      });
      setSuccess(
        `Company fund ${modalType === 'ADDITION' ? 'addition' : 'withdrawal'} recorded.`,
      );
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record entry');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) return null;

  const summary = data?.summary;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">
              Company Fund Ledger
            </h1>
            <p className="text-sm text-neutral-400">
              Retained profit allocated to the company, additions &amp;
              withdrawals
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openModal('ADDITION')}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-neutral-200 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Funds
            </button>
            <button
              onClick={() => openModal('WITHDRAWAL')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-900 text-white rounded-lg text-xs font-medium hover:bg-neutral-800"
            >
              <Minus className="w-3.5 h-3.5" /> Withdraw Funds
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-neutral-100 pb-2 text-xs font-medium">
          <Link
            href="/finance"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Overview
          </Link>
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
            href="/partners"
            className="px-3 py-1.5 rounded-md text-neutral-600 hover:bg-neutral-100"
          >
            Partner Ledgers
          </Link>
          <span className="px-3 py-1.5 rounded-md bg-neutral-900 text-white">
            Company Fund
          </span>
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

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Profit Allocated"
            value={
              loading
                ? '—'
                : formatPaise(summary?.totalAllocatedPaise ?? 0)
            }
            note="From finalized vehicle sales"
          />
          <StatCard
            label="Fund Additions"
            value={
              loading
                ? '—'
                : formatPaise(summary?.totalAdditionsPaise ?? 0)
            }
            note="Manual additions to fund"
          />
          <StatCard
            label="Fund Withdrawals"
            value={
              loading
                ? '—'
                : formatPaise(summary?.totalWithdrawalsPaise ?? 0)
            }
            note="Withdrawn from company fund"
          />
          <StatCard
            label="Current Balance"
            value={
              loading
                ? '—'
                : formatPaise(summary?.currentBalancePaise ?? 0)
            }
            note="Allocated + additions − withdrawals"
          />
        </div>

        {/* Two-column: Allocations & Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Profit Allocations (from sales) */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-neutral-500" />
              Company Profit Allocations
            </h2>

            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !data || data.allocations.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                No company profit allocations yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-100 text-left text-neutral-400">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Sale / Buyer</th>
                      <th className="py-2 pr-3">Branch</th>
                      <th className="py-2 pr-3 text-right">Share %</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-50">
                    {data.allocations.map((alloc) => {
                      const sale = alloc.saleId as unknown as {
                        _id: string;
                        buyerName: string;
                        saleDate: string;
                      } | null;
                      const branch = alloc.branchId as unknown as {
                        _id: string;
                        name: string;
                      } | null;

                      return (
                        <tr
                          key={alloc._id}
                          className="hover:bg-neutral-50/60"
                        >
                          <td className="py-2.5 pr-3 text-neutral-600 whitespace-nowrap">
                            {formatDate(alloc.createdAt)}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-neutral-900">
                            {sale ? (
                              <Link
                                href={`/sales/${sale._id}`}
                                className="hover:underline"
                              >
                                Sale to {sale.buyerName}
                              </Link>
                            ) : (
                              'Sale'
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-neutral-600">
                            {branch?.name ?? '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-neutral-600">
                            {alloc.percentage}%
                          </td>
                          <td className="py-2.5 text-right font-semibold text-neutral-900 whitespace-nowrap">
                            {formatPaise(alloc.amountPaise)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Fund Transactions (additions & withdrawals) */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
              <ArrowRight className="w-4 h-4 text-neutral-500" />
              Fund Additions &amp; Withdrawals
            </h2>

            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !data || data.transactions.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                No company fund transactions recorded.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-50 text-xs">
                {data.transactions.map((tx) => {
                  const isAddition = tx.type === 'COMPANY_FUND_ADDITION';
                  return (
                    <li
                      key={tx._id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-neutral-900">
                          {tx.description}
                        </p>
                        <p className="text-neutral-400 text-[11px]">
                          {formatDate(tx.transactionDate)} ·{' '}
                          {tx.type.replace(/_/g, ' ')}
                          {tx.sourceAccountId
                            ? ` · From: ${tx.sourceAccountId.name}`
                            : tx.destinationAccountId
                              ? ` · To: ${tx.destinationAccountId.name}`
                              : ''}
                        </p>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <span
                          className={`font-semibold block ${
                            isAddition
                              ? 'text-emerald-600'
                              : 'text-red-600'
                          }`}
                        >
                          {isAddition ? '+' : '−'}
                          {formatPaise(tx.amountPaise)}
                        </span>
                        <span
                          className={`text-[10px] font-medium ${
                            tx.status === 'POSTED'
                              ? 'text-emerald-600'
                              : 'text-neutral-400'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                {modalType === 'ADDITION'
                  ? 'Add Funds to Company'
                  : 'Withdraw from Company Fund'}
              </h3>
              <p className="text-xs text-neutral-500">
                {modalType === 'ADDITION'
                  ? 'Record an addition to the company fund from a business account.'
                  : 'Record a withdrawal from the company fund to a business account.'}
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Account (optional)
                </label>
                <select
                  value={modalAccountId}
                  onChange={(e) => setModalAccountId(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">None (record only)</option>
                  {accounts.map((a) => (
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
                    required
                    value={modalAmountInput}
                    onChange={(e) => setModalAmountInput(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={modalDate}
                    onChange={(e) => setModalDate(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Retained profit transfer"
                  value={modalDescription}
                  onChange={(e) => setModalDescription(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={modalMethod}
                    onChange={(e) =>
                      setModalMethod(
                        e.target.value as TransactionPaymentMethod,
                      )
                    }
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Reference / UTR
                  </label>
                  <input
                    type="text"
                    value={modalRef}
                    onChange={(e) => setModalRef(e.target.value)}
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
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submitting
                    ? 'Recording...'
                    : modalType === 'ADDITION'
                      ? 'Record Addition'
                      : 'Record Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
