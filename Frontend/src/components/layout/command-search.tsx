'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Car,
  ShoppingCart,
  TrendingUp,
  Plus,
  LayoutDashboard,
  Wallet,
  Users,
  Landmark,
  BarChart3,
  Loader2,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatPaise, formatDate } from '@/lib/currency';
import { useBranches } from '@/hooks/use-branches';

interface SearchVehicle {
  _id: string;
  registrationNumber: string;
  make: string;
  model: string;
  manufacturingYear?: number;
  status: string;
  branchId?: { name?: string };
}

interface SearchPurchase {
  _id: string;
  sellerName: string;
  sellerPhone?: string;
  purchasePrice: number;
  purchaseDate: string;
  vehicleId?: { registrationNumber?: string; make?: string; model?: string };
  branchId?: { name?: string };
}

interface SearchSale {
  _id: string;
  buyerName: string;
  buyerPhone?: string;
  salePrice: number;
  saleDate: string;
  status: string;
  vehicleId?: { registrationNumber?: string; make?: string; model?: string };
  branchId?: { name?: string };
}

interface SearchResponse {
  vehicles: SearchVehicle[];
  purchases: SearchPurchase[];
  sales: SearchSale[];
}

interface CommandItem {
  id: string;
  href: string;
  group: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon: 'vehicle' | 'purchase' | 'sale' | 'action';
}

const QUICK_ACTIONS: CommandItem[] = [
  { id: 'act-new-purchase', href: '/purchases/new', group: 'Quick Actions', title: 'New Purchase', subtitle: 'Record a vehicle purchase', icon: 'action' },
  { id: 'act-new-expense', href: '/expenses/new', group: 'Quick Actions', title: 'Add Expense', subtitle: 'Record vehicle or general expense', icon: 'action' },
  { id: 'act-new-sale', href: '/sales/new', group: 'Quick Actions', title: 'New Sale', subtitle: 'Create a vehicle sale', icon: 'action' },
  { id: 'act-dashboard', href: '/dashboard', group: 'Navigation', title: 'Dashboard', icon: 'action' },
  { id: 'act-vehicles', href: '/vehicles', group: 'Navigation', title: 'Vehicles', icon: 'vehicle' },
  { id: 'act-finance', href: '/finance', group: 'Navigation', title: 'Finance & Receivables', icon: 'action' },
  { id: 'act-partners', href: '/partners', group: 'Navigation', title: 'Partner Ledgers', icon: 'action' },
  { id: 'act-company-fund', href: '/company-fund', group: 'Navigation', title: 'Company Fund', icon: 'action' },
  { id: 'act-reports', href: '/reports', group: 'Navigation', title: 'Reports', icon: 'action' },
];

export function CommandSearch() {
  const router = useRouter();
  const { activeBranch } = useBranches();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResponse>({
    vehicles: [],
    purchases: [],
    sales: [],
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const openModal = () => {
    setQuery('');
    setResults({ vehicles: [], purchases: [], sales: [] });
    setActiveIndex(0);
    setLoading(false);
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setQuery('');
    setResults({ vehicles: [], purchases: [], sales: [] });
    setActiveIndex(0);
    setLoading(false);
  };

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => {
          if (prev) {
            return false;
          }
          setQuery('');
          setResults({ vehicles: [], purchases: [], sales: [] });
          setActiveIndex(0);
          setLoading(false);
          return true;
        });
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 10);
      return () => clearTimeout(id);
    }
  }, [open]);

  // Debounced search
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ q: trimmed });
      if (activeBranch && activeBranch !== 'all') {
        params.set('branchId', activeBranch);
      }
      apiFetch<SearchResponse>(`/search?${params.toString()}`)
        .then((res) => {
          if (!cancelled) {
            setResults(res);
            setActiveIndex(0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults({ vehicles: [], purchases: [], sales: [] });
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, activeBranch]);

  const items: CommandItem[] = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return QUICK_ACTIONS;

    const list: CommandItem[] = [];

    for (const v of results.vehicles) {
      list.push({
        id: `veh-${v._id}`,
        href: `/vehicles/${v._id}`,
        group: 'Vehicles',
        title: `${v.registrationNumber} · ${v.make} ${v.model}`,
        subtitle: [v.manufacturingYear, v.branchId?.name].filter(Boolean).join(' · '),
        badge: v.status,
        icon: 'vehicle',
      });
    }

    for (const s of results.sales) {
      list.push({
        id: `sale-${s._id}`,
        href: `/sales/${s._id}`,
        group: 'Sales',
        title: s.buyerName,
        subtitle: [
          s.vehicleId?.registrationNumber,
          formatPaise(s.salePrice),
          formatDate(s.saleDate),
        ]
          .filter(Boolean)
          .join(' · '),
        badge: s.status,
        icon: 'sale',
      });
    }

    for (const p of results.purchases) {
      list.push({
        id: `pur-${p._id}`,
        href: `/purchases/${p._id}`,
        group: 'Purchases',
        title: p.sellerName,
        subtitle: [
          p.vehicleId?.registrationNumber,
          formatPaise(p.purchasePrice),
          formatDate(p.purchaseDate),
        ]
          .filter(Boolean)
          .join(' · '),
        icon: 'purchase',
      });
    }

    return list;
  }, [query, results]);

  const handleSelect = (item: CommandItem) => {
    setOpen(false);
    router.push(item.href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length > 0 ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        items.length > 0 ? (i - 1 + items.length) % items.length : 0,
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      handleSelect(items[activeIndex]);
    }
  };

  const renderIcon = (item: CommandItem) => {
    if (item.icon === 'vehicle') return <Car className="w-4 h-4 text-neutral-500" />;
    if (item.icon === 'purchase') return <ShoppingCart className="w-4 h-4 text-neutral-500" />;
    if (item.icon === 'sale') return <TrendingUp className="w-4 h-4 text-neutral-500" />;
    if (item.id === 'act-dashboard') return <LayoutDashboard className="w-4 h-4 text-neutral-500" />;
    if (item.id === 'act-finance') return <Wallet className="w-4 h-4 text-neutral-500" />;
    if (item.id === 'act-partners') return <Users className="w-4 h-4 text-neutral-500" />;
    if (item.id === 'act-company-fund') return <Landmark className="w-4 h-4 text-neutral-500" />;
    if (item.id === 'act-reports') return <BarChart3 className="w-4 h-4 text-neutral-500" />;
    return <Plus className="w-4 h-4 text-neutral-500" />;
  };

  return (
    <>
      {/* Trigger button in topbar */}
      <button
        type="button"
        onClick={openModal}
        aria-label="Quick search"
        className="flex items-center gap-2 text-xs text-neutral-500 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg px-2.5 py-1.5 transition-colors"
      >
        <Search className="w-3.5 h-3.5 text-neutral-400" />
        <span className="hidden md:inline text-neutral-400">
          Search vehicles, buyers, sellers...
        </span>
        <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white border border-neutral-200 rounded text-neutral-400">
          ⌘K
        </kbd>
      </button>

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-[12vh] px-3 sm:px-4"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-lg bg-white rounded-xl border border-neutral-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-neutral-100">
              {loading ? (
                <Loader2 className="w-4 h-4 text-neutral-400 animate-spin shrink-0" />
              ) : (
                <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              )}
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (!val.trim()) {
                    setResults({ vehicles: [], purchases: [], sales: [] });
                    setLoading(false);
                  }
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search reg no., make/model, buyer, or seller..."
                className="flex-1 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close search"
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto py-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-neutral-400">
                  {loading ? 'Searching...' : 'No matching vehicles, sales, or purchases'}
                </div>
              ) : (
                items.map((item, idx) => {
                  const showGroup =
                    idx === 0 || items[idx - 1].group !== item.group;
                  const isActive = idx === activeIndex;
                  return (
                    <div key={item.id}>
                      {showGroup && (
                        <div className="px-3.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          {item.group}
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelect(item)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors ${
                          isActive ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-md bg-neutral-100 flex items-center justify-center shrink-0">
                            {renderIcon(item)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-neutral-900 truncate">
                              {item.title}
                            </p>
                            {item.subtitle && (
                              <p className="text-xs text-neutral-400 truncate">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        {item.badge && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-neutral-200 text-neutral-600 bg-white shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden sm:flex items-center justify-between px-3.5 py-2 border-t border-neutral-100 bg-neutral-50/70 text-[11px] text-neutral-400">
              <span>↑↓ to navigate · Enter to open</span>
              <span>Esc to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
