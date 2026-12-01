'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, CreditCard, CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { useBranches } from '@/hooks/use-branches';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise, rupeesToPaise } from '@/lib/currency';
import type { Account, AccountType } from '@/types';

export default function AccountsPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();
  const { branches } = useBranches();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // New account modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('BANK');
  const [branchId, setBranchId] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [openingBalanceInput, setOpeningBalanceInput] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loading = loadedBranch !== activeBranch;

  const loadAccounts = useCallback(async () => {
    const query =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';
    try {
      const res = await apiFetch<Account[]>(`/accounts${query}`);
      setAccounts(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounts');
    } finally {
      setLoadedBranch(activeBranch);
    }
  }, [activeBranch]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    const query =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';

    apiFetch<Account[]>(`/accounts${query}`)
      .then((res) => {
        if (!cancelled) {
          setAccounts(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load accounts',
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSuccess('');

    if (!name.trim()) {
      setError('Account name is required.');
      return;
    }

    const openingPaise = openingBalanceInput
      ? rupeesToPaise(openingBalanceInput) ?? 0
      : 0;

    setSaving(true);
    try {
      await apiFetch('/accounts', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          type,
          branchId: branchId || undefined,
          accountNumber: accountNumber.trim() || undefined,
          bankName: bankName.trim() || undefined,
          openingBalance: openingPaise,
          notes: notes.trim() || undefined,
        }),
      });

      setSuccess('Account created successfully.');
      setShowNewModal(false);
      setName('');
      setAccountNumber('');
      setBankName('');
      setOpeningBalanceInput('');
      setNotes('');
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (account: Account) => {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/accounts/${account._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account');
    }
  };

  if (authLoading) return null;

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
                Business Accounts
              </h1>
              <p className="text-sm text-neutral-400">
                Manage cash drawers, bank accounts, and online balances
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Account
          </button>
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

        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No accounts found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-xs font-medium text-neutral-400">
                    <th className="px-4 py-3">Account Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Branch / Scope</th>
                    <th className="px-4 py-3">Account / Bank Details</th>
                    <th className="px-4 py-3 text-right">Opening Balance</th>
                    <th className="px-4 py-3 text-right">Current Balance</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50 text-xs">
                  {accounts.map((acc) => (
                    <tr
                      key={acc._id}
                      className="hover:bg-neutral-50/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-neutral-900">
                        {acc.name}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">{acc.type}</td>
                      <td className="px-4 py-3 text-neutral-600">
                        {acc.branchId ? acc.branchId.name : 'Central'}
                      </td>
                      <td className="px-4 py-3 text-neutral-500">
                        {acc.bankName ?? ''}{' '}
                        {acc.accountNumber ? `(${acc.accountNumber})` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-neutral-600">
                        {formatPaise(acc.openingBalance)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-neutral-900 whitespace-nowrap">
                        {formatPaise(acc.currentBalance)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleToggleActive(acc)}
                          className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                            acc.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                          }`}
                        >
                          {acc.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Account Modal */}
        {showNewModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleCreate}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Add Business Account
              </h3>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Account Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kannur Cash Drawer"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Account Type *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  >
                    <option value="CASH">Cash Drawer</option>
                    <option value="BANK">Bank Account</option>
                    <option value="UPI">UPI Account</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Branch
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  >
                    <option value="">Central / Company-wide</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {type !== 'CASH' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Federal Bank"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">
                      Account / UPI ID
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1234567890"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Opening Balance (₹)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={openingBalanceInput}
                  onChange={(e) => setOpeningBalanceInput(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
