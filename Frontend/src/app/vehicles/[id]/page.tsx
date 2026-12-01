'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pencil } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiFetch, resolveReceiptUrl } from '@/lib/api';
import { formatPaise, formatDate } from '@/lib/currency';
import type { VehicleDetailResponse, VehicleStatus } from '@/types';

const statusColors: Record<VehicleStatus, string> = {
  AVAILABLE: 'bg-green-50 text-green-700',
  RESERVED: 'bg-yellow-50 text-yellow-700',
  SOLD: 'bg-neutral-100 text-neutral-500',
  INACTIVE: 'bg-red-50 text-red-600',
};

export default function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { loading: authLoading } = useRequireAuth();
  const [data, setData] = useState<VehicleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<VehicleDetailResponse>(`/vehicles/${id}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, authLoading]);

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link */}
        <Link
          href="/vehicles"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All Vehicles
        </Link>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>
        ) : data ? (
          <>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-neutral-900">
                  {data.vehicle.make} {data.vehicle.model}
                  {data.vehicle.variant && <span className="text-neutral-400 text-base ml-1">({data.vehicle.variant})</span>}
                </h1>
                <p className="text-sm text-neutral-400 font-mono mt-0.5">{data.vehicle.registrationNumber}</p>
                {data.vehicle.imageUrl && (
                  <a
                    href={resolveReceiptUrl(data.vehicle.imageUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-3"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveReceiptUrl(data.vehicle.imageUrl)}
                      alt={data.vehicle.registrationNumber}
                      className="w-36 h-24 rounded-lg object-cover border border-neutral-200 hover:opacity-90 transition-opacity"
                    />
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[data.vehicle.status]}`}>
                  {data.vehicle.status}
                </span>
                <Link
                  href={`/vehicles/${id}/edit`}
                  className="inline-flex items-center gap-1.5 text-sm border border-neutral-200 rounded-lg px-3 py-1.5 text-neutral-600 hover:bg-neutral-50"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Link>
              </div>
            </div>

            {/* Info grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Section title="Vehicle Details">
                <InfoRow label="Branch" value={data.vehicle.branchId?.name ?? '—'} />
                <InfoRow label="Year" value={String(data.vehicle.manufacturingYear)} />
                <InfoRow label="Fuel" value={data.vehicle.fuelType} />
                <InfoRow label="Transmission" value={data.vehicle.transmission} />
                <InfoRow label="Odometer" value={`${data.vehicle.odometer.toLocaleString('en-IN')} km`} />
                {data.vehicle.color && <InfoRow label="Color" value={data.vehicle.color} />}
                {data.vehicle.ownershipCount && <InfoRow label="Owners" value={String(data.vehicle.ownershipCount)} />}
                {data.vehicle.chassisNumber && <InfoRow label="Chassis No" value={data.vehicle.chassisNumber} />}
                {data.vehicle.engineNumber && <InfoRow label="Engine No" value={data.vehicle.engineNumber} />}
                {data.vehicle.description && <InfoRow label="Notes" value={data.vehicle.description} />}
              </Section>

              <Section title="Purchase & Investment">
                {data.vehicle.purchaseId ? (
                  <>
                    <InfoRow label="Purchase Date" value={formatDate(data.vehicle.purchaseId.purchaseDate)} />
                    <InfoRow label="Purchase Price" value={formatPaise(data.purchasePricePaise)} />
                    <InfoRow label="Seller" value={data.vehicle.purchaseId.sellerName} />
                    {data.vehicle.purchaseId.sellerPhone && <InfoRow label="Seller Phone" value={data.vehicle.purchaseId.sellerPhone} />}
                    {data.vehicle.purchaseId.ownershipTransferStatus && (
                      <InfoRow label="RC Transfer" value={data.vehicle.purchaseId.ownershipTransferStatus} />
                    )}
                  </>
                ) : (
                  <p className="text-sm text-neutral-400">No purchase record</p>
                )}
                <div className="border-t border-neutral-100 pt-3 mt-3 space-y-2">
                  <InfoRow label="Vehicle Expenses" value={formatPaise(data.totalExpensesPaise)} />
                  <InfoRow
                    label="Total Investment"
                    value={formatPaise(data.totalRecordedInvestmentPaise)}
                    bold
                  />
                </div>
              </Section>
            </div>

            {/* Expenses table */}
            <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
                <h3 className="text-sm font-semibold text-neutral-900">Vehicle Expenses</h3>
                <Link
                  href={`/expenses/new?vehicleId=${id}&branchId=${data.vehicle.branchId?._id ?? ''}`}
                  className="text-xs text-neutral-500 hover:text-neutral-900 border border-neutral-200 rounded-lg px-2.5 py-1"
                >
                  + Add Expense
                </Link>
              </div>
              {data.expenses.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-sm text-neutral-400">No expenses recorded</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-neutral-100 bg-neutral-50/50">
                        <th className="text-left px-4 py-2 font-medium text-neutral-500">Date</th>
                        <th className="text-left px-4 py-2 font-medium text-neutral-500">Category</th>
                        <th className="text-left px-4 py-2 font-medium text-neutral-500">Description</th>
                        <th className="text-left px-4 py-2 font-medium text-neutral-500 hidden sm:table-cell">Paid By</th>
                        <th className="text-right px-4 py-2 font-medium text-neutral-500">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.expenses.map((e) => (
                        <tr key={e._id} className="border-b border-neutral-50">
                          <td className="px-4 py-2 text-neutral-600">{formatDate(e.expenseDate)}</td>
                          <td className="px-4 py-2 text-neutral-600">{e.category}</td>
                          <td className="px-4 py-2 text-neutral-700">{e.description}</td>
                          <td className="px-4 py-2 text-neutral-600 hidden sm:table-cell">{e.paidBy?.name ?? '—'}</td>
                          <td className="px-4 py-2 text-right text-neutral-900 font-medium">{formatPaise(e.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-neutral-200">
                        <td colSpan={4} className="px-4 py-2 text-right text-sm font-medium text-neutral-500">Total</td>
                        <td className="px-4 py-2 text-right text-sm font-semibold text-neutral-900">{formatPaise(data.totalExpensesPaise)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-neutral-100 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-neutral-900 mb-3">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-neutral-400 shrink-0">{label}</span>
      <span className={`text-right ${bold ? 'font-semibold text-neutral-900' : 'text-neutral-700'}`}>{value}</span>
    </div>
  );
}
