'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Eye, Pencil } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch, resolveReceiptUrl } from '@/lib/api';
import { formatPaise } from '@/lib/currency';
import type { Vehicle, PaginatedResponse, VehicleStatus } from '@/types';

const statusColors: Record<VehicleStatus, string> = {
  AVAILABLE: 'bg-green-50 text-green-700',
  RESERVED: 'bg-yellow-50 text-yellow-700',
  SOLD: 'bg-neutral-100 text-neutral-500',
  INACTIVE: 'bg-red-50 text-red-600',
};

export default function VehiclesPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();
  const router = useRouter();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [total, setTotal] = useState(0);
  const [pageState, setPageState] = useState({ branch: activeBranch, page: 1 });
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fuelFilter, setFuelFilter] = useState('');
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');

  const page = pageState.branch === activeBranch ? pageState.page : 1;

  const queryParams = new URLSearchParams();
  if (activeBranch !== 'all') queryParams.set('branchId', activeBranch);
  if (search.trim()) queryParams.set('search', search.trim());
  if (statusFilter) queryParams.set('status', statusFilter);
  if (fuelFilter) queryParams.set('fuelType', fuelFilter);
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  queryParams.set('sortBy', 'createdAt');
  queryParams.set('sortOrder', 'desc');
  const queryKey = queryParams.toString();
  const loading = loadedQuery !== queryKey;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<PaginatedResponse<Vehicle>>(`/vehicles?${queryKey}`)
      .then((res) => {
        if (!cancelled) {
          setVehicles(res.items);
          setTotal(res.total);
          setTotalPages(res.totalPages);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load vehicles');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedQuery(queryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, queryKey]);

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">Vehicles</h1>
            <p className="text-sm text-neutral-400">{total} vehicle{total !== 1 ? 's' : ''}</p>
          </div>
          <button
            onClick={() => router.push('/purchases/new')}
            className="inline-flex items-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Purchase
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search reg no, make, model..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageState({ branch: activeBranch, page: 1 });
              }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="RESERVED">Reserved</option>
            <option value="SOLD">Sold</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <select
            value={fuelFilter}
            onChange={(e) => {
              setFuelFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Fuel Types</option>
            <option value="PETROL">Petrol</option>
            <option value="DIESEL">Diesel</option>
            <option value="CNG">CNG</option>
            <option value="ELECTRIC">Electric</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : vehicles.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No vehicles found</p>
              <p className="text-xs text-neutral-300 mt-1">Add your first vehicle through a purchase.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/50">
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Reg No</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Make / Model</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden sm:table-cell">Year</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden md:table-cell">Branch</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden lg:table-cell">Purchase Price</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-neutral-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicles.map((v) => (
                    <tr key={v._id} className="border-b border-neutral-50 hover:bg-neutral-50/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs">
                        <div className="flex items-center gap-2.5">
                          {v.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={resolveReceiptUrl(v.imageUrl)}
                              alt={v.registrationNumber}
                              className="w-8 h-8 rounded object-cover border border-neutral-200 shrink-0"
                            />
                          )}
                          <span>{v.registrationNumber}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-neutral-900">{v.make}</span>{' '}
                        <span className="text-neutral-500">{v.model}</span>
                        {v.variant && <span className="text-neutral-400 text-xs ml-1">({v.variant})</span>}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-neutral-600">{v.manufacturingYear}</td>
                      <td className="px-4 py-3 hidden md:table-cell text-neutral-600">{v.branchId?.name ?? '—'}</td>
                      <td className="px-4 py-3 hidden lg:table-cell text-neutral-600">
                        {v.purchaseId ? formatPaise((v.purchaseId as unknown as { purchasePrice: number }).purchasePrice) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[v.status]}`}>
                          {v.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/vehicles/${v._id}`}
                            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={`/vehicles/${v._id}/edit`}
                            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100">
              <p className="text-xs text-neutral-400">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPageState({ branch: activeBranch, page: Math.max(1, page - 1) })}
                  className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50"
                >
                  Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPageState({ branch: activeBranch, page: page + 1 })}
                  className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
