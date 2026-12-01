'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Receipt,
  DollarSign,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { StatCard } from '@/components/dashboard/stat-card';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise, rupeesToPaise, toDateInputValue } from '@/lib/currency';
import type {
  Account,
  PartnerLedgerResponse,
  ProfitAllocation,
  TransactionPaymentMethod,
  User,
} from '@/types';

export default function PartnersPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();

  const [partners, setPartners] = useState<User[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [ledger, setLedger] = useState<PartnerLedgerResponse | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modals
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [selectedAlloc, setSelectedAlloc] = useState<ProfitAllocation | null>(
    null,
  );
  const [settleSourceId, setSettleSourceId] = useState('');
  const [settleAmountInput, setSettleAmountInput] = useState('');
  const [settleDate, setSettleDate] = useState(toDateInputValue(null));
  const [settleMethod, setSettleMethod] =
    useState<TransactionPaymentMethod>('BANK_TRANSFER');
  const [settleRef, setSettleRef] = useState('');
  const [settleNotes, setSettleNotes] = useState('');
  const [submittingSettle, setSubmittingSettle] = useState(false);

  // Reimbursement modal
  const [showReimburseModal, setShowReimburseModal] = useState(false);
  const [reimburseSourceId, setReimburseSourceId] = useState('');
  const [reimburseAmountInput, setReimburseAmountInput] = useState('');
  const [reimburseDate, setReimburseDate] = useState(toDateInputValue(null));
  const [reimburseMethod, setReimburseMethod] =
    useState<TransactionPaymentMethod>('BANK_TRANSFER');
  const [reimburseRef, setReimburseRef] = useState('');
  const [reimburseNotes, setReimburseNotes] = useState('');
  const [submittingReimburse, setSubmittingReimburse] = useState(false);

  // Capital / Drawings modal
  const [showCapitalModal, setShowCapitalModal] = useState(false);
  const [capitalType, setCapitalType] = useState<'CONTRIBUTION' | 'WITHDRAWAL'>(
    'CONTRIBUTION',
  );
  const [capitalAccountId, setCapitalAccountId] = useState('');
  const [capitalAmountInput, setCapitalAmountInput] = useState('');
  const [capitalDate, setCapitalDate] = useState(toDateInputValue(null));
  const [capitalRef, setCapitalRef] = useState('');
  const [capitalNotes, setCapitalNotes] = useState('');
  const [submittingCapital, setSubmittingCapital] = useState(false);

  const queryKey = `${selectedPartnerId}-${activeBranch}`;
  const loading = loadedKey !== queryKey;

  const loadLedger = useCallback(async () => {
    if (!selectedPartnerId) return;
    const branchQuery =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';
    try {
      const res = await apiFetch<PartnerLedgerResponse>(
        `/finance/partner-ledger/${selectedPartnerId}${branchQuery}`,
      );
      setLedger(res);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load partner ledger',
      );
    } finally {
      setLoadedKey(queryKey);
    }
  }, [selectedPartnerId, activeBranch, queryKey]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    // Load partners list & active accounts
    Promise.all([
      apiFetch<User[]>('/users'),
      apiFetch<Account[]>(
        `/accounts?isActive=true${
          activeBranch && activeBranch !== 'all' ? `&branchId=${activeBranch}` : ''
        }`,
      ),
    ])
      .then(([usersList, accsList]) => {
        if (!cancelled) {
          setPartners(usersList);
          setAccounts(accsList);
          setSelectedPartnerId((prev) =>
            prev || (usersList[0]?.id || usersList[0]?._id || ''),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, activeBranch]);

  useEffect(() => {
    if (!selectedPartnerId) return;
    let cancelled = false;
    const branchQuery =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';

    apiFetch<PartnerLedgerResponse>(
      `/finance/partner-ledger/${selectedPartnerId}${branchQuery}`,
    )
      .then((res) => {
        if (!cancelled) {
          setLedger(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load partner ledger',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(queryKey);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPartnerId, activeBranch, queryKey]);

  // Handle Settle Profit
  const openSettleModal = (alloc: ProfitAllocation) => {
    setSelectedAlloc(alloc);
    const remaining = alloc.amountPaise - (alloc.settledAmountPaise ?? 0);
    setSettleAmountInput(String(remaining / 100));
    setSettleSourceId(accounts[0]?._id ?? '');
    setSettleDate(toDateInputValue(null));
    setSettleRef('');
    setSettleNotes('');
    setShowSettleModal(true);
  };

  const handleSettleProfit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlloc || submittingSettle) return;
    setError('');
    setSuccess('');

    if (!settleSourceId) {
      setError('Please select source account.');
      return;
    }
    const amountPaise = rupeesToPaise(settleAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid settlement amount.');
      return;
    }

    setSubmittingSettle(true);
    try {
      await apiFetch('/transactions/partner-settlement', {
        method: 'POST',
        body: JSON.stringify({
          allocationId: selectedAlloc._id,
          sourceAccountId: settleSourceId,
          amountPaise,
          paymentDate: settleDate,
          paymentMethod: settleMethod,
          referenceNumber: settleRef.trim() || undefined,
          notes: settleNotes.trim() || undefined,
        }),
      });
      setSuccess('Profit settlement recorded successfully.');
      setShowSettleModal(false);
      setSelectedAlloc(null);
      await loadLedger();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to record settlement',
      );
    } finally {
      setSubmittingSettle(false);
    }
  };

  // Handle Reimbursement
  const openReimburseModal = () => {
    const outstanding = ledger?.summary.reimbursementsPayablePaise ?? 0;
    setReimburseAmountInput(String(outstanding / 100));
    setReimburseSourceId(accounts[0]?._id ?? '');
    setReimburseDate(toDateInputValue(null));
    setReimburseRef('');
    setReimburseNotes('');
    setShowReimburseModal(true);
  };

  const handleReimburse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReimburse) return;
    setError('');
    setSuccess('');

    if (!reimburseSourceId) {
      setError('Please select source account.');
      return;
    }
    const amountPaise = rupeesToPaise(reimburseAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid reimbursement amount.');
      return;
    }

    const branchId =
      activeBranch && activeBranch !== 'all'
        ? activeBranch
        : accounts.find((a) => a._id === reimburseSourceId)?.branchId?._id ??
          accounts[0]?.branchId?._id;

    if (!branchId) {
      setError('Unable to identify branch.');
      return;
    }

    setSubmittingReimburse(true);
    try {
      await apiFetch('/transactions/partner-reimbursement', {
        method: 'POST',
        body: JSON.stringify({
          partnerUserId: selectedPartnerId,
          branchId,
          sourceAccountId: reimburseSourceId,
          amountPaise,
          paymentDate: reimburseDate,
          paymentMethod: reimburseMethod,
          referenceNumber: reimburseRef.trim() || undefined,
          notes: reimburseNotes.trim() || undefined,
        }),
      });
      setSuccess('Reimbursement recorded successfully.');
      setShowReimburseModal(false);
      await loadLedger();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to record reimbursement',
      );
    } finally {
      setSubmittingReimburse(false);
    }
  };

  // Handle Capital / Drawings
  const handleCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCapital) return;
    setError('');
    setSuccess('');

    if (!capitalAccountId) {
      setError('Please select account.');
      return;
    }
    const amountPaise = rupeesToPaise(capitalAmountInput);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid amount.');
      return;
    }

    const branchId =
      activeBranch && activeBranch !== 'all'
        ? activeBranch
        : accounts.find((a) => a._id === capitalAccountId)?.branchId?._id ??
          accounts[0]?.branchId?._id;

    if (!branchId) {
      setError('Unable to identify branch.');
      return;
    }

    const endpoint =
      capitalType === 'CONTRIBUTION'
        ? '/transactions/partner-capital-contribution'
        : '/transactions/partner-withdrawal';

    setSubmittingCapital(true);
    try {
      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          partnerUserId: selectedPartnerId,
          branchId,
          accountId: capitalAccountId,
          amountPaise,
          transactionDate: capitalDate,
          referenceNumber: capitalRef.trim() || undefined,
          notes: capitalNotes.trim() || undefined,
        }),
      });
      setSuccess(
        `${
          capitalType === 'CONTRIBUTION' ? 'Capital contribution' : 'Drawing'
        } recorded.`,
      );
      setShowCapitalModal(false);
      setCapitalAmountInput('');
      setCapitalNotes('');
      await loadLedger();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record entry');
    } finally {
      setSubmittingCapital(false);
    }
  };

  if (authLoading) return null;

  const summary = ledger?.summary;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header & Partner Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">
              Partner Financial Ledgers
            </h1>
            <p className="text-sm text-neutral-400">
              Profit allocations, settlements, expense reimbursements, and capital
            </p>
          </div>

          {/* Switcher Buttons */}
          <div className="flex items-center gap-2 bg-neutral-100 p-1 rounded-lg">
            {partners.map((p) => {
              const pid = p.id || p._id || '';
              const isSelected = pid === selectedPartnerId;
              return (
                <button
                  key={pid}
                  onClick={() => setSelectedPartnerId(pid)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    isSelected
                      ? 'bg-white text-neutral-900 shadow-sm'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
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

        {/* Action Bar */}
        <div className="flex items-center justify-between bg-white border border-neutral-100 rounded-xl p-4">
          <span className="text-sm font-semibold text-neutral-900">
            Active Ledger: {ledger?.partner.name}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={openReimburseModal}
              disabled={
                !summary || summary.reimbursementsPayablePaise <= 0
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-neutral-200 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
            >
              <Receipt className="w-3.5 h-3.5" /> Reimburse Expenses
            </button>
            <button
              onClick={() => {
                setCapitalAccountId(accounts[0]?._id ?? '');
                setCapitalDate(toDateInputValue(null));
                setShowCapitalModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-900 text-white rounded-lg text-xs font-medium hover:bg-neutral-800"
            >
              <DollarSign className="w-3.5 h-3.5" /> Capital / Drawing
            </button>
          </div>
        </div>

        {/* Balance Overview Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Profit Share Payable"
            value={loading ? '—' : formatPaise(summary?.profitPayablePaise ?? 0)}
            note={`Allocated ${formatPaise(
              summary?.profitAllocatedPaise ?? 0,
            )} · Paid ${formatPaise(summary?.profitSettledPaise ?? 0)}`}
          />
          <StatCard
            label="Reimbursements Payable"
            value={
              loading
                ? '—'
                : formatPaise(summary?.reimbursementsPayablePaise ?? 0)
            }
            note={`Paid ${formatPaise(
              summary?.reimbursementsPaidPaise ?? 0,
            )} of ${formatPaise(summary?.reimbursementsEntitledPaise ?? 0)}`}
          />
          <StatCard
            label="Net Capital Balance"
            value={loading ? '—' : formatPaise(summary?.netCapitalPaise ?? 0)}
            note={`Invested ${formatPaise(
              summary?.capitalContributedPaise ?? 0,
            )} · Drawn ${formatPaise(summary?.capitalWithdrawnPaise ?? 0)}`}
          />
          <StatCard
            label="Total Net Payable"
            value={
              loading ? '—' : formatPaise(summary?.totalNetPayablePaise ?? 0)
            }
            note="Profit payable + reimbursements due"
          />
        </div>

        {/* Profit Allocations Table */}
        <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-neutral-900">
            Profit Allocations &amp; Settlements
          </h2>

          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !ledger || ledger.allocations.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">
              No profit allocations recorded for this partner.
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
                    <th className="py-2 pr-3 text-right">Allocated</th>
                    <th className="py-2 pr-3 text-right">Settled</th>
                    <th className="py-2 pr-3 text-right">Remaining Due</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {ledger.allocations.map((alloc) => {
                    const remaining =
                      alloc.amountPaise - (alloc.settledAmountPaise ?? 0);
                    const sale = alloc.saleId as unknown as {
                      _id: string;
                      buyerName: string;
                      saleDate: string;
                    } | null;
                    const branch =
                      typeof alloc.branchId === 'object' && alloc.branchId !== null
                        ? (alloc.branchId as { _id: string; code?: string; name?: string })
                        : null;

                    return (
                      <tr key={alloc._id} className="hover:bg-neutral-50/60">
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
                          {branch?.name ?? (typeof alloc.branchId === 'string' ? alloc.branchId : '—')}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-neutral-600">
                          {alloc.percentage}%
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                          {formatPaise(alloc.amountPaise)}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-emerald-600 font-medium whitespace-nowrap">
                          {formatPaise(alloc.settledAmountPaise ?? 0)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">
                          <span
                            className={
                              remaining > 0 ? 'text-amber-600' : 'text-neutral-400'
                            }
                          >
                            {formatPaise(remaining)}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`inline-flex px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                              alloc.status === 'SETTLED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : alloc.status === 'PARTIALLY_SETTLED'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : alloc.status === 'REVERSED'
                                ? 'bg-neutral-100 text-neutral-500 border-neutral-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {alloc.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {alloc.status !== 'SETTLED' &&
                          alloc.status !== 'REVERSED' &&
                          remaining > 0 ? (
                            <button
                              onClick={() => openSettleModal(alloc)}
                              className="px-2.5 py-1 bg-neutral-900 text-white rounded text-xs font-medium hover:bg-neutral-800"
                            >
                              Settle
                            </button>
                          ) : (
                            <span className="text-neutral-400 text-xs">
                              {alloc.status === 'REVERSED' ? 'Reversed' : 'Paid'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Transactions & Reimbursements Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Partner Transactions Card */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">
              Settlements, Drawings &amp; Contributions
            </h2>
            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !ledger || ledger.transactions.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                No financial transactions recorded for this partner.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-50 text-xs">
                {ledger.transactions.map((tx) => (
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
                        {tx.sourceAccountId
                          ? `From: ${tx.sourceAccountId.name}`
                          : `To: ${tx.destinationAccountId?.name ?? '—'}`}
                      </p>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span className="font-semibold text-neutral-900 block">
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
                ))}
              </ul>
            )}
          </div>

          {/* Expenses Paid By Partner Card */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">
              Business Expenses Paid from Personal Funds
            </h2>
            {loading ? (
              <div className="py-8 flex justify-center">
                <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
              </div>
            ) : !ledger || ledger.expensesPaid.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                No personal business expenses recorded for this partner.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-50 text-xs">
                {ledger.expensesPaid.map((exp) => (
                  <li
                    key={exp._id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">
                        {exp.description}
                      </p>
                      <p className="text-neutral-400 text-[11px]">
                        {formatDate(exp.expenseDate)} · {exp.category}
                        {exp.vehicleId
                          ? ` · ${exp.vehicleId.registrationNumber}`
                          : ' · General'}
                      </p>
                    </div>
                    <span className="font-semibold text-neutral-900 shrink-0">
                      {formatPaise(exp.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Settle Profit Modal */}
        {showSettleModal && selectedAlloc && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleSettleProfit}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Settle Partner Profit
              </h3>
              <p className="text-xs text-neutral-500">
                Transfer actual funds from business account to partner for this
                allocation.
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Source Account (Pay From) *
                </label>
                <select
                  value={settleSourceId}
                  onChange={(e) => setSettleSourceId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select source account</option>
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
                    value={settleAmountInput}
                    onChange={(e) => setSettleAmountInput(e.target.value)}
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
                    value={settleDate}
                    onChange={(e) => setSettleDate(e.target.value)}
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
                    value={settleMethod}
                    onChange={(e) =>
                      setSettleMethod(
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
                    placeholder="e.g. UTR987654"
                    value={settleRef}
                    onChange={(e) => setSettleRef(e.target.value)}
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
                  placeholder="e.g. Partial settlement"
                  value={settleNotes}
                  onChange={(e) => setSettleNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettleModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSettle}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submittingSettle ? 'Recording...' : 'Confirm Settlement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Reimbursement Modal */}
        {showReimburseModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleReimburse}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Reimburse Partner Expenses
              </h3>
              <p className="text-xs text-neutral-500">
                Pay back personal funds used by {ledger?.partner.name} for
                business expenses.
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Source Account (Pay From) *
                </label>
                <select
                  value={reimburseSourceId}
                  onChange={(e) => setReimburseSourceId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select source account</option>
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
                    value={reimburseAmountInput}
                    onChange={(e) => setReimburseAmountInput(e.target.value)}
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
                    value={reimburseDate}
                    onChange={(e) => setReimburseDate(e.target.value)}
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
                    value={reimburseMethod}
                    onChange={(e) =>
                      setReimburseMethod(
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
                    value={reimburseRef}
                    onChange={(e) => setReimburseRef(e.target.value)}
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
                  value={reimburseNotes}
                  onChange={(e) => setReimburseNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReimburseModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReimburse}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submittingReimburse ? 'Recording...' : 'Record Reimbursement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Capital / Drawings Modal */}
        {showCapitalModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleCapital}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Partner Capital Movement
              </h3>

              <div className="flex gap-2 p-1 bg-neutral-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCapitalType('CONTRIBUTION')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md ${
                    capitalType === 'CONTRIBUTION'
                      ? 'bg-white text-neutral-900 shadow-sm'
                      : 'text-neutral-500'
                  }`}
                >
                  Capital Contribution (In)
                </button>
                <button
                  type="button"
                  onClick={() => setCapitalType('WITHDRAWAL')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md ${
                    capitalType === 'WITHDRAWAL'
                      ? 'bg-white text-neutral-900 shadow-sm'
                      : 'text-neutral-500'
                  }`}
                >
                  Personal Drawing (Out)
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  {capitalType === 'CONTRIBUTION'
                    ? 'Receiving Account (Deposit To) *'
                    : 'Source Account (Withdraw From) *'}
                </label>
                <select
                  value={capitalAccountId}
                  onChange={(e) => setCapitalAccountId(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select account</option>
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
                    value={capitalAmountInput}
                    onChange={(e) => setCapitalAmountInput(e.target.value)}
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
                    value={capitalDate}
                    onChange={(e) => setCapitalDate(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Reference / UTR
                </label>
                <input
                  type="text"
                  value={capitalRef}
                  onChange={(e) => setCapitalRef(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={capitalNotes}
                  onChange={(e) => setCapitalNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCapitalModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCapital}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submittingCapital
                    ? 'Recording...'
                    : `Record ${
                        capitalType === 'CONTRIBUTION'
                          ? 'Contribution'
                          : 'Drawing'
                      }`}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
