'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranches } from '@/hooks/use-branches';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import {
  formatPaise,
  rupeesToPaise,
  toDateInputValue,
} from '@/lib/currency';
import type {
  PaginatedResponse,
  Vehicle,
  VehicleDetailResponse,
} from '@/types';

export default function NewSalePage() {
  const { loading: authLoading } = useRequireAuth();
  const { branches } = useBranches();
  const { activeBranch } = useBranch();
  const router = useRouter();

  const [branchId, setBranchId] = useState(
    activeBranch !== 'all' ? activeBranch : '',
  );
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [vehicleId, setVehicleId] = useState('');
  const [vehicleDetail, setVehicleDetail] =
    useState<VehicleDetailResponse | null>(null);

  const [saleDate, setSaleDate] = useState(toDateInputValue(null));
  const [salePriceInput, setSalePriceInput] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading || !branchId) {
      return;
    }
    let cancelled = false;
    Promise.all([
      apiFetch<PaginatedResponse<Vehicle>>(
        `/vehicles?branchId=${branchId}&status=AVAILABLE&limit=100`,
      ),
      apiFetch<PaginatedResponse<Vehicle>>(
        `/vehicles?branchId=${branchId}&status=RESERVED&limit=100`,
      ),
    ])
      .then(([avail, resv]) => {
        if (!cancelled) {
          setVehicles([...avail.items, ...resv.items]);
          setLoadingVehicles(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVehicles([]);
          setLoadingVehicles(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, branchId]);

  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;
    apiFetch<VehicleDetailResponse>(`/vehicles/${vehicleId}`)
      .then((res) => {
        if (!cancelled) setVehicleDetail(res);
      })
      .catch(() => {
        if (!cancelled) setVehicleDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleId]);

  const handleBranchChange = (nextBranch: string) => {
    setBranchId(nextBranch);
    setVehicleId('');
    setVehicleDetail(null);
    setVehicles([]);
    if (nextBranch) setLoadingVehicles(true);
  };

  const salePricePaise = rupeesToPaise(salePriceInput);
  const estimatedProfitPaise =
    salePricePaise !== null && vehicleDetail
      ? salePricePaise - vehicleDetail.totalRecordedInvestmentPaise
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (!branchId) {
      setError('Please select a branch.');
      return;
    }
    if (!vehicleId) {
      setError('Please select a vehicle.');
      return;
    }
    if (!buyerName.trim()) {
      setError('Buyer name is required.');
      return;
    }
    if (salePricePaise === null || salePricePaise < 0) {
      setError('Enter a valid sale price.');
      return;
    }

    setSaving(true);
    try {
      const created = await apiFetch<{ sale: { _id: string } }>('/sales', {
        method: 'POST',
        body: JSON.stringify({
          branchId,
          vehicleId,
          saleDate,
          salePrice: salePricePaise,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim() || undefined,
          buyerAddress: buyerAddress.trim() || undefined,
          paymentNotes: paymentNotes.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      router.push(`/sales/${created.sale._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sale');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/sales"
            className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">
              New Vehicle Sale (Draft)
            </h1>
            <p className="text-sm text-neutral-400">
              Create a draft sale and review profit before finalizing.
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">
              Branch &amp; Vehicle
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Branch *
                </label>
                <select
                  value={branchId}
                  onChange={(e) => handleBranchChange(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
                >
                  <option value="">Select branch</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Vehicle *
                </label>
                <select
                  value={vehicleId}
                  onChange={(e) => {
                    setVehicleId(e.target.value);
                    if (!e.target.value) setVehicleDetail(null);
                  }}
                  disabled={!branchId || loadingVehicles}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300 disabled:bg-neutral-50"
                >
                  <option value="">
                    {!branchId
                      ? 'Select branch first'
                      : loadingVehicles
                      ? 'Loading vehicles...'
                      : vehicles.length === 0
                      ? 'No available vehicles'
                      : 'Select vehicle'}
                  </option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.registrationNumber} — {v.make} {v.model} (
                      {v.manufacturingYear})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {vehicleDetail && (
              <div className="bg-neutral-50 border border-neutral-100 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-neutral-400 block">Purchase Price</span>
                  <span className="font-semibold text-neutral-900">
                    {formatPaise(vehicleDetail.purchasePricePaise)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    Vehicle Expenses ({vehicleDetail.expenses.length})
                  </span>
                  <span className="font-semibold text-neutral-900">
                    {formatPaise(vehicleDetail.totalExpensesPaise)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    Recorded Investment
                  </span>
                  <span className="font-semibold text-neutral-900">
                    {formatPaise(vehicleDetail.totalRecordedInvestmentPaise)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    Estimated Profit
                  </span>
                  <span
                    className={`font-semibold ${
                      estimatedProfitPaise === null
                        ? 'text-neutral-400'
                        : estimatedProfitPaise > 0
                        ? 'text-emerald-600'
                        : estimatedProfitPaise < 0
                        ? 'text-red-600'
                        : 'text-neutral-700'
                    }`}
                  >
                    {estimatedProfitPaise === null
                      ? 'Enter sale price'
                      : formatPaise(estimatedProfitPaise)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900">
              Sale &amp; Buyer Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Sale Date *
                </label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Sale Price (₹) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 90000"
                  value={salePriceInput}
                  onChange={(e) => setSalePriceInput(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Buyer Name *
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  required
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Buyer Phone
                </label>
                <input
                  type="text"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Buyer Address
              </label>
              <input
                type="text"
                value={buyerAddress}
                onChange={(e) => setBuyerAddress(e.target.value)}
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Payment Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Bank transfer + cash balance"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <Link
              href="/sales"
              className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving ? 'Saving Draft...' : 'Save Sale Draft'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
