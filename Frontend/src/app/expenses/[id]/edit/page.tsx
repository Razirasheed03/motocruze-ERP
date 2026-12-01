'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ReceiptUpload } from '@/components/ui/receipt-upload';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranches } from '@/hooks/use-branches';
import { apiFetch } from '@/lib/api';
import {
  paiseToRupeesInput,
  rupeesToPaise,
  toDateInputValue,
} from '@/lib/currency';
import type {
  Expense,
  ExpenseCategory,
  ExpenseScope,
  PaginatedResponse,
  PaymentMethod,
  User,
  Vehicle,
} from '@/types';

const CATEGORIES: ExpenseCategory[] = [
  'PETROL',
  'INSURANCE',
  'MECHANICAL',
  'SERVICE',
  'CLEANING',
  'TRANSPORT',
  'DOCUMENTATION',
  'ADVERTISEMENT',
  'OFFICE',
  'OTHER',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'CASH',
  'UPI',
  'BANK_TRANSFER',
  'CARD',
  'OTHER',
];

export default function EditExpensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { loading: authLoading } = useRequireAuth();
  const { branches } = useBranches();
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    branchId: '',
    scope: 'VEHICLE' as ExpenseScope,
    vehicleId: '',
    category: 'OTHER' as ExpenseCategory,
    description: '',
    amountInput: '',
    expenseDate: '',
    paidBy: '',
    paymentMethod: 'CASH' as PaymentMethod,
    notes: '',
    receiptUrl: '',
  });

  useEffect(() => {
    if (authLoading) return;
    Promise.all([
      apiFetch<Expense>(`/expenses/${id}`),
      apiFetch<User[]>('/users').catch(() => [] as User[]),
    ])
      .then(([exp, userList]) => {
        setUsers(userList);
        setForm({
          branchId: exp.branchId?._id ?? '',
          scope: exp.scope,
          vehicleId: exp.vehicleId?._id ?? '',
          category: exp.category,
          description: exp.description,
          amountInput: paiseToRupeesInput(exp.amount),
          expenseDate: toDateInputValue(exp.expenseDate),
          paidBy: exp.paidBy?._id ?? '',
          paymentMethod: exp.paymentMethod,
          notes: exp.notes ?? '',
          receiptUrl: exp.receiptUrl ?? '',
        });
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load expense'),
      )
      .finally(() => setLoading(false));
  }, [id, authLoading]);

  useEffect(() => {
    if (authLoading || !form.branchId || form.scope !== 'VEHICLE') {
      return;
    }
    let cancelled = false;
    apiFetch<PaginatedResponse<Vehicle>>(
      `/vehicles?branchId=${form.branchId}&limit=100`,
    )
      .then((res) => {
        if (!cancelled) setVehicles(res.items);
      })
      .catch(() => {
        if (!cancelled) setVehicles([]);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, form.branchId, form.scope]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSuccess('');

    if (form.scope === 'VEHICLE' && !form.vehicleId) {
      setError('Please select a vehicle for a vehicle-specific expense.');
      return;
    }
    const amountPaise = rupeesToPaise(form.amountInput);
    if (amountPaise === null || amountPaise <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/expenses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          branchId: form.branchId,
          scope: form.scope,
          vehicleId: form.scope === 'VEHICLE' ? form.vehicleId : null,
          category: form.category,
          description: form.description.trim(),
          amount: amountPaise,
          expenseDate: form.expenseDate,
          paidBy: form.paidBy || null,
          paymentMethod: form.paymentMethod,
          notes: form.notes.trim() || undefined,
          receiptUrl: form.receiptUrl.trim() || undefined,
        }),
      });
      setSuccess('Expense updated successfully.');
      setTimeout(() => router.push('/expenses'), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update expense');
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20">
          <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <Link
          href="/expenses"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Expenses
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900">Edit Expense</h1>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Scope *
              </label>
              <select
                value={form.scope}
                onChange={(e) => {
                  const nextScope = e.target.value as ExpenseScope;
                  setForm((f) => ({
                    ...f,
                    scope: nextScope,
                    vehicleId: nextScope === 'GENERAL' ? '' : f.vehicleId,
                  }));
                }}
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
              >
                <option value="VEHICLE">Vehicle Expense</option>
                <option value="GENERAL">General Branch Expense</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Branch *
              </label>
              <select
                value={form.branchId}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    branchId: e.target.value,
                    vehicleId: '',
                  }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                required
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {form.scope === 'VEHICLE' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-500 mb-1">
                  Vehicle *
                </label>
                <select
                  value={form.vehicleId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, vehicleId: e.target.value }))
                  }
                  className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                  required
                >
                  <option value="">Select vehicle</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.registrationNumber} — {v.make} {v.model} (
                      {v.manufacturingYear})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    category: e.target.value as ExpenseCategory,
                  }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Expense Date *
              </label>
              <input
                type="date"
                value={form.expenseDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, expenseDate: e.target.value }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Amount (₹) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={form.amountInput}
                onChange={(e) =>
                  setForm((f) => ({ ...f, amountInput: e.target.value }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Payment Method *
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    paymentMethod: e.target.value as PaymentMethod,
                  }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">
                Paid By (Optional)
              </label>
              <select
                value={form.paidBy}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paidBy: e.target.value }))
                }
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
              >
                <option value="">Company / Unspecified</option>
                {users.map((u) => (
                  <option key={u._id ?? u.id} value={u._id ?? u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <ReceiptUpload
                value={form.receiptUrl}
                onChange={(url) =>
                  setForm((f) => ({ ...f, receiptUrl: url }))
                }
                label="Receipt / Bill Photo (Optional)"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Description *
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Notes
            </label>
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              rows={2}
              className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Link
              href="/expenses"
              className="px-4 py-2 text-sm text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
