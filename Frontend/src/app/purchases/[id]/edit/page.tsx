'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranches } from '@/hooks/use-branches';
import { apiFetch } from '@/lib/api';
import { rupeesToPaise, paiseToRupeesInput, toDateInputValue } from '@/lib/currency';
import type { Purchase } from '@/types';

export default function EditPurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { loading: authLoading } = useRequireAuth();
  const { branches } = useBranches();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    branchId: '',
    purchaseDate: '',
    purchasePriceInput: '',
    sellerName: '',
    sellerPhone: '',
    sellerAddress: '',
    sellerNotes: '',
    ownershipTransferStatus: 'PENDING',
    notes: '',
  });

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  useEffect(() => {
    if (authLoading) return;
    apiFetch<Purchase>(`/purchases/${id}`)
      .then((p) => {
        setForm({
          branchId: p.branchId?._id ?? '',
          purchaseDate: toDateInputValue(p.purchaseDate),
          purchasePriceInput: paiseToRupeesInput(p.purchasePrice),
          sellerName: p.sellerName,
          sellerPhone: p.sellerPhone ?? '',
          sellerAddress: p.sellerAddress ?? '',
          sellerNotes: p.sellerNotes ?? '',
          ownershipTransferStatus: p.ownershipTransferStatus ?? 'PENDING',
          notes: p.notes ?? '',
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed'))
      .finally(() => setLoading(false));
  }, [id, authLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const pricePaise = rupeesToPaise(form.purchasePriceInput);
    if (pricePaise === null || pricePaise < 0) { setError('Enter a valid purchase price.'); return; }

    setSaving(true);
    try {
      await apiFetch(`/purchases/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          branchId: form.branchId,
          purchaseDate: form.purchaseDate,
          purchasePrice: pricePaise,
          sellerName: form.sellerName,
          sellerPhone: form.sellerPhone || undefined,
          sellerAddress: form.sellerAddress || undefined,
          sellerNotes: form.sellerNotes || undefined,
          ownershipTransferStatus: form.ownershipTransferStatus,
          notes: form.notes || undefined,
        }),
      });
      setSuccess('Purchase updated successfully.');
      setTimeout(() => router.push(`/purchases/${id}`), 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20"><div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" /></div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <Link href={`/purchases/${id}`} className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Purchase
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900">Edit Purchase</h1>

        {error && <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>}
        {success && <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-3 text-sm text-green-700">{success}</div>}

        <form onSubmit={handleSubmit} className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Branch *</label>
              <select value={form.branchId} onChange={(e) => set('branchId', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300">
                {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
            </div>
            <Field label="Purchase Date *" type="date" value={form.purchaseDate} onChange={(v) => set('purchaseDate', v)} />
            <Field label="Purchase Price (₹) *" value={form.purchasePriceInput} onChange={(v) => set('purchasePriceInput', v)} />
            <SelectField label="RC Transfer Status" value={form.ownershipTransferStatus} onChange={(v) => set('ownershipTransferStatus', v)} options={['PENDING', 'IN_PROGRESS', 'COMPLETED']} />
            <Field label="Seller Name *" value={form.sellerName} onChange={(v) => set('sellerName', v)} />
            <Field label="Seller Phone" value={form.sellerPhone} onChange={(v) => set('sellerPhone', v)} />
          </div>
          <Field label="Seller Address" value={form.sellerAddress} onChange={(v) => set('sellerAddress', v)} />
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Notes</label>
            <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300 resize-none" rows={3} />
          </div>
          <div className="flex justify-end gap-2">
            <Link href={`/purchases/${id}`} className="px-4 py-2 text-sm text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50">Cancel</Link>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-neutral-500 mb-1">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300" />
    </div>
  );
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div>
      <label className="block text-xs font-medium text-neutral-500 mb-1">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}
