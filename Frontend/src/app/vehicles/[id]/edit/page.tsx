'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiFetch } from '@/lib/api';
import type { VehicleDetailResponse, FuelType, TransmissionType, VehicleStatus } from '@/types';

export default function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { loading: authLoading } = useRequireAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    registrationNumber: '',
    make: '',
    model: '',
    variant: '',
    manufacturingYear: '',
    fuelType: 'PETROL' as FuelType,
    transmission: 'MANUAL' as TransmissionType,
    color: '',
    odometer: '',
    ownershipCount: '',
    chassisNumber: '',
    engineNumber: '',
    description: '',
    status: 'AVAILABLE' as VehicleStatus,
  });

  useEffect(() => {
    if (authLoading) return;
    apiFetch<VehicleDetailResponse>(`/vehicles/${id}`)
      .then((res) => {
        const v = res.vehicle;
        setForm({
          registrationNumber: v.registrationNumber,
          make: v.make,
          model: v.model,
          variant: v.variant ?? '',
          manufacturingYear: String(v.manufacturingYear),
          fuelType: v.fuelType,
          transmission: v.transmission,
          color: v.color ?? '',
          odometer: String(v.odometer),
          ownershipCount: v.ownershipCount ? String(v.ownershipCount) : '',
          chassisNumber: v.chassisNumber ?? '',
          engineNumber: v.engineNumber ?? '',
          description: v.description ?? '',
          status: v.status,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed'))
      .finally(() => setLoading(false));
  }, [id, authLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/vehicles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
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
        }),
      });
      await apiFetch(`/vehicles/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: form.status }),
      });
      setSuccess('Vehicle updated successfully.');
      setTimeout(() => router.push(`/vehicles/${id}`), 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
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
        <Link href={`/vehicles/${id}`} className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Vehicle
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900">Edit Vehicle</h1>

        {error && <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>}
        {success && <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-3 text-sm text-green-700">{success}</div>}

        <form onSubmit={handleSubmit} className="bg-white border border-neutral-100 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Registration No *" value={form.registrationNumber} onChange={(v) => setForm((f) => ({ ...f, registrationNumber: v }))} />
            <Field label="Make *" value={form.make} onChange={(v) => setForm((f) => ({ ...f, make: v }))} />
            <Field label="Model *" value={form.model} onChange={(v) => setForm((f) => ({ ...f, model: v }))} />
            <Field label="Variant" value={form.variant} onChange={(v) => setForm((f) => ({ ...f, variant: v }))} />
            <Field label="Manufacturing Year *" type="number" value={form.manufacturingYear} onChange={(v) => setForm((f) => ({ ...f, manufacturingYear: v }))} />
            <SelectField label="Fuel Type *" value={form.fuelType} onChange={(v) => setForm((f) => ({ ...f, fuelType: v as FuelType }))} options={['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'OTHER']} />
            <SelectField label="Transmission *" value={form.transmission} onChange={(v) => setForm((f) => ({ ...f, transmission: v as TransmissionType }))} options={['MANUAL', 'AUTOMATIC', 'OTHER']} />
            <Field label="Color" value={form.color} onChange={(v) => setForm((f) => ({ ...f, color: v }))} />
            <Field label="Odometer (km) *" type="number" value={form.odometer} onChange={(v) => setForm((f) => ({ ...f, odometer: v }))} />
            <Field label="Ownership Count" type="number" value={form.ownershipCount} onChange={(v) => setForm((f) => ({ ...f, ownershipCount: v }))} />
            <Field label="Chassis Number" value={form.chassisNumber} onChange={(v) => setForm((f) => ({ ...f, chassisNumber: v }))} />
            <Field label="Engine Number" value={form.engineNumber} onChange={(v) => setForm((f) => ({ ...f, engineNumber: v }))} />
            <SelectField label="Status" value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v as VehicleStatus }))} options={['AVAILABLE', 'RESERVED', 'SOLD', 'INACTIVE']} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Notes</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300 resize-none"
              rows={3}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Link href={`/vehicles/${id}`} className="px-4 py-2 text-sm text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50">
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
