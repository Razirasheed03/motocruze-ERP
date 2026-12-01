'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Car,
  ShoppingCart,
  Receipt,
  TrendingUp,
  Wallet,
  Users,
  Building2,
  BarChart3,
  Settings,
  BookOpen,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  implemented: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, implemented: true },
  { label: 'Vehicles', href: '/vehicles', icon: Car, implemented: true },
  { label: 'Purchases', href: '/purchases', icon: ShoppingCart, implemented: true },
  { label: 'Expenses', href: '/expenses', icon: Receipt, implemented: true },
  { label: 'Sales', href: '/sales', icon: TrendingUp, implemented: true },
  { label: 'Finance', href: '/finance', icon: Wallet, implemented: true },
  { label: 'Partners', href: '/partners', icon: Users, implemented: true },
  { label: 'Company Fund', href: '/company-fund', icon: Building2, implemented: true },
  { label: 'Reports', href: '/reports', icon: BarChart3, implemented: true },
  { label: 'How to Use', href: '/guide', icon: BookOpen, implemented: true },
  { label: 'Settings', href: '/settings', icon: Settings, implemented: true },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-30 h-full w-60 bg-white border-r border-neutral-100 flex flex-col transition-transform duration-200 ease-in-out',
          'lg:translate-x-0 lg:static lg:z-auto',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-neutral-100">
          <div>
            <span className="text-lg font-semibold tracking-tight text-neutral-900">
              MotoCruze
            </span>
            <p className="text-xs text-neutral-400 mt-0.5">Business Management</p>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden text-neutral-400 hover:text-neutral-600 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-0.5">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <li key={item.href}>
                  <Link
                    href={item.implemented ? item.href : '#'}
                    onClick={item.implemented ? onClose : (e) => e.preventDefault()}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-neutral-900 text-white'
                        : item.implemented
                        ? 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                        : 'text-neutral-300 cursor-not-allowed',
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {!item.implemented && (
                      <span className="text-[10px] font-normal text-neutral-300 border border-neutral-200 rounded px-1 py-0.5">
                        Soon
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-neutral-100">
          <p className="text-xs text-neutral-400">MotoCruze ERP · v1.0</p>
        </div>
      </aside>
    </>
  );
}
