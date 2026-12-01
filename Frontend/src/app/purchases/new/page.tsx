'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ReceiptUpload } from '@/components/ui/receipt-upload';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranches } from '@/hooks/use-branches';
import { apiFetch } from '@/lib/api';
import { rupeesToPaise, toDateInputValue } from '@/lib/currency';
import type { FuelType, TransmissionType } from '@/types';

export default function NewPurchasePage() {
  const { loading: authLoading } = useRequireAuth();
  const { branches } = useBranches();
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    branchId: '',
    purchaseDate: toDateInputValue(null),
    purchasePriceInput: '',
    sellerName: '',
    sellerPhone: '',
    sellerAddress: '',
    sellerNotes: '',
    notes: '',
    registrationNumber: '',
    make: '',
    model: '',
    variant: '',
    manufacturingYear: String(new Date().getFullYear()),
    fuelType: 'PETROL' as FuelType,
    transmission: 'MANUAL' as TransmissionType,
    color: '',
    odometer: '0',
    ownershipCount: '',
    chassisNumber: '',
    engineNumber: '',
    description: '',
    imageUrl: '',
  });

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (!form.branchId) { setError('Please select a branch.'); return; }
    if (!form.registrationNumber.trim()) { setError('Registration number is required.'); return; }
    if (!form.make.trim()) { setError('Make is required.'); return; }
    if (!form.model.trim()) { setError('Model is required.'); return; }
    if (!form.sellerName.trim()) { setError('Seller name is required.'); return; }

    const pricePaise = rupeesToPaise(form.purchasePriceInput);
    if (pricePaise === null || pricePaise < 0) { setError('Enter a valid purchase price.'); return; }

    setSaving(true);
    try {
      await apiFetch('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          branchId: form.branchId,
          purchaseDate: form.purchaseDate,
          purchasePrice: pricePaise,
          sellerName: form.sellerName,
          sellerPhone: form.sellerPhone || undefined,
          sellerAddress: form.sellerAddress || undefined,
          sellerNotes: form.sellerNotes || undefined,
          notes: form.notes || undefined,
          vehicle: {
            registrationNumber: form.registrationNumber,
            make: form.make,
            model: form.model,
            variant: form.variant || undefined,
            manufacturingYear: Number(form.manufacturingYear),
            fuelType: form.fuelType,
            transmission: form.transmission,
            color: form.color || undefined,
            odometer: Number(form.odometer),
            ownershipCount: form.ownershipCount ? Number(form.ownershipCount) : undefined,
            chassisNumber: form.chassisNumber || undefined,
            engineNumber: form.engineNumber || undefined,
            description: form.description || undefined,
            imageUrl: form.imageUrl || undefined,
          },
        }),
      });
      router.push('/purchases');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create purchase');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <Link href="/purchases" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="w-3.5 h-3.5" /> All Purchases
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900">New Purchase</h1>

        {error && <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Purchase info */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">Purchase Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Branch *</label>
                <select value={form.branchId} onChange={(e) => set('branchId', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300" required>
                  <option value="">Select branch</option>
                  {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Purchase Date *</label>
                <input type="date" value={form.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Purchase Price (₹) *</label>
                <input type="text" inputMode="decimal" placeholder="e.g. 250000" value={form.purchasePriceInput} onChange={(e) => set('purchasePriceInput', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300" required />
              </div>
            </div>
          </div>

          {/* Seller info */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">Seller Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Seller Name *" value={form.sellerName} onChange={(v) => set('sellerName', v)} />
              <Field label="Seller Phone" value={form.sellerPhone} onChange={(v) => set('sellerPhone', v)} />
            </div>
            <Field label="Seller Address" value={form.sellerAddress} onChange={(v) => set('sellerAddress', v)} />
            <Field label="Seller Notes" value={form.sellerNotes} onChange={(v) => set('sellerNotes', v)} />
          </div>

          {/* Vehicle info */}
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">Vehicle Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Registration No *" value={form.registrationNumber} onChange={(v) => set('registrationNumber', v)} />
              <Field label="Make *" value={form.make} onChange={(v) => set('make', v)} />
              <Field label="Model *" value={form.model} onChange={(v) => set('model', v)} />
              <Field label="Variant" value={form.variant} onChange={(v) => set('variant', v)} />
              <Field label="Year *" type="number" value={form.manufacturingYear} onChange={(v) => set('manufacturingYear', v)} />
              <SelectField label="Fuel Type *" value={form.fuelType} onChange={(v) => set('fuelType', v)} options={['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'OTHER']} />
              <SelectField label="Transmission *" value={form.transmission} onChange={(v) => set('transmission', v)} options={['MANUAL', 'AUTOMATIC', 'OTHER']} />
              <Field label="Color" value={form.color} onChange={(v) => set('color', v)} />
              <Field label="Odometer (km)" type="number" value={form.odometer} onChange={(v) => set('odometer', v)} />
              <Field label="Ownership Count" type="number" value={form.ownershipCount} onChange={(v) => set('ownershipCount', v)} />
              <Field label="Chassis Number" value={form.chassisNumber} onChange={(v) => set('chassisNumber', v)} />
              <Field label="Engine Number" value={form.engineNumber} onChange={(v) => set('engineNumber', v)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Notes</label>
              <textarea value={form.description} onChange={(e) => set('description', e.target.value)} className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300 resize-none" rows={3} />
            </div>
            <div className="sm:col-span-2">
              <ReceiptUpload
                value={form.imageUrl}
                onChange={(url) => set('imageUrl', url)}
                label="Vehicle Photo (Optional)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Link href="/purchases" className="px-4 py-2 text-sm text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50">Cancel</Link>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Purchase'}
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
