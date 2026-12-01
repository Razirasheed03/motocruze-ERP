'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiFetch } from '@/lib/api';
import { formatPaise, formatDate } from '@/lib/currency';
import type { Purchase } from '@/types';

export default function PurchaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { loading: authLoading } = useRequireAuth();
  const router = useRouter();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    apiFetch<Purchase>(`/purchases/${id}`)
      .then(setPurchase)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed'))
      .finally(() => setLoading(false));
  }, [id, authLoading]);

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this purchase and its associated vehicle? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await apiFetch(`/purchases/${id}`, { method: 'DELETE' });
      router.push('/purchases');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
      setDeleting(false);
    }
  };

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <Link href="/purchases" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="w-3.5 h-3.5" /> All Purchases
        </Link>

        {loading ? (
          <div className="flex items-center justify-center py-20"><div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" /></div>
        ) : error ? (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>
        ) : purchase ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-neutral-900">Purchase Details</h1>
                <p className="text-sm text-neutral-400 mt-0.5">{formatDate(purchase.purchaseDate)} · {purchase.branchId?.name ?? '—'}</p>
              </div>
              <div className="flex gap-2">
                <Link href={`/purchases/${id}/edit`} className="inline-flex items-center gap-1.5 text-sm border border-neutral-200 rounded-lg px-3 py-1.5 text-neutral-600 hover:bg-neutral-50">
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Link>
                <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-1.5 text-sm border border-red-200 rounded-lg px-3 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50">
                  <Trash2 className="w-3.5 h-3.5" /> {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-semibold text-neutral-900 mb-3">Purchase Information</h3>
                <InfoRow label="Price" value={formatPaise(purchase.purchasePrice)} />
                <InfoRow label="Date" value={formatDate(purchase.purchaseDate)} />
                <InfoRow label="Branch" value={purchase.branchId?.name ?? '—'} />
                {purchase.ownershipTransferStatus && <InfoRow label="RC Transfer" value={purchase.ownershipTransferStatus} />}
                {purchase.notes && <InfoRow label="Notes" value={purchase.notes} />}
              </div>

              <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-semibold text-neutral-900 mb-3">Seller</h3>
                <InfoRow label="Name" value={purchase.sellerName} />
                {purchase.sellerPhone && <InfoRow label="Phone" value={purchase.sellerPhone} />}
                {purchase.sellerAddress && <InfoRow label="Address" value={purchase.sellerAddress} />}
                {purchase.sellerNotes && <InfoRow label="Notes" value={purchase.sellerNotes} />}
              </div>
            </div>

            {/* Associated vehicle */}
            {purchase.vehicleId && (
              <div className="bg-white border border-neutral-100 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-neutral-900 mb-3">Associated Vehicle</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <span className="text-neutral-400 text-xs">Reg No</span>
                    <p className="font-mono text-neutral-900">{purchase.vehicleId.registrationNumber}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400 text-xs">Make / Model</span>
                    <p className="text-neutral-900">{purchase.vehicleId.make} {purchase.vehicleId.model}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400 text-xs">Year</span>
                    <p className="text-neutral-900">{purchase.vehicleId.manufacturingYear}</p>
                  </div>
                  <div>
                    <Link href={`/vehicles/${purchase.vehicleId._id}`} className="text-sm text-neutral-600 underline hover:text-neutral-900">
                      View Vehicle →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-neutral-400 shrink-0">{label}</span>
      <span className="text-neutral-700 text-right">{value}</span>
    </div>
  );
}
