'use client';

import Link from 'next/link';
import {
  ShoppingCart,
  Receipt,
  TrendingUp,
  Users,
  ArrowRight,
  Building2,
  Wallet,
  Camera,
  Search,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';

const FLOW_STEPS = [
  {
    step: '1',
    title: 'Purchase',
    desc: 'Add vehicle & purchase price. Status becomes Available.',
    href: '/purchases/new',
    icon: ShoppingCart,
  },
  {
    step: '2',
    title: 'Expenses',
    desc: 'Log petrol, service, or repairs against the vehicle.',
    href: '/expenses/new',
    icon: Receipt,
  },
  {
    step: '3',
    title: 'Sell & Finalize',
    desc: 'Create sale & finalize to lock profit and split shares.',
    href: '/sales/new',
    icon: TrendingUp,
  },
  {
    step: '4',
    title: 'Settle & Track',
    desc: 'Collect buyer dues and settle partner profit or bills.',
    href: '/partners',
    icon: Users,
  },
];

const CONCEPTS = [
  {
    title: 'Profit Allocation vs Settlement',
    badge: 'Partners',
    points: [
      'Finalizing a sale calculates profit and allocates shares (Razi, Nadeem, Company).',
      'No cash moves yet. Record actual payouts under Partners → Settle (partial payouts allowed).',
    ],
  },
  {
    title: 'Reimbursements',
    badge: 'Personal Money',
    points: [
      'Paid a business bill from personal money? Select your name in Paid By when adding the expense.',
      'It adds to your Reimbursements Payable. Pay it back later via Partners → Reimburse.',
    ],
  },
  {
    title: 'Capital Contributions',
    badge: 'Investment',
    points: [
      'Money invested into the business by a partner.',
      'Tracked separately from profit share and reimbursements.',
    ],
  },
  {
    title: 'Company Fund vs Bank/Cash',
    badge: 'Accounting',
    points: [
      'Company Fund is a retained-profit ledger, not a separate bank account.',
      'Actual money sits in Kannur Cash, Malappuram Cash, and Federal Bank (Finance → Accounts).',
    ],
  },
  {
    title: 'Vehicle vs General Expense',
    badge: 'Profit Rule',
    points: [
      'Vehicle expenses reduce that specific vehicle’s profit.',
      'General expenses (office, ads, rent) are excluded from individual vehicle profit.',
    ],
  },
  {
    title: 'Customer Receivables',
    badge: 'Sales',
    points: [
      'If a buyer pays in parts, the remaining balance appears in Finance → Receivables.',
      'Record each installment there until balance due reaches ₹0.',
    ],
  },
];

export default function GuidePage() {
  const { loading } = useRequireAuth();
  if (loading) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">How to Use MotoCruze</h1>
          <p className="text-sm text-neutral-400">
            Quick reference for daily workflow and partner accounting.
          </p>
        </div>

        {/* 4-Step Flow */}
        <div className="bg-white border border-neutral-100 rounded-xl p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3">
            Standard Vehicle Flow
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {FLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.step}
                  href={item.href}
                  className="group relative border border-neutral-100 hover:border-neutral-300 rounded-xl p-4 bg-neutral-50/50 hover:bg-white transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-neutral-900 text-white text-xs font-semibold flex items-center justify-center">
                        {item.step}
                      </span>
                      <span className="text-sm font-semibold text-neutral-900">
                        {item.title}
                      </span>
                    </div>
                    <Icon className="w-4 h-4 text-neutral-400 group-hover:text-neutral-700" />
                  </div>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    {item.desc}
                  </p>
                  {idx < FLOW_STEPS.length - 1 && (
                    <ArrowRight className="hidden lg:block w-3.5 h-3.5 text-neutral-300 absolute -right-2.5 top-1/2 -translate-y-1/2 bg-white rounded-full" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Key Concepts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CONCEPTS.map((c) => (
            <div
              key={c.title}
              className="bg-white border border-neutral-100 rounded-xl p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-900">{c.title}</h3>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                  {c.badge}
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-neutral-600">
                {c.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span className="w-1 h-1 rounded-full bg-neutral-400 mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Shortcuts & Tips */}
        <div className="bg-white border border-neutral-100 rounded-xl p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3">
            Handy Shortcuts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-neutral-600">
            <div className="flex items-start gap-2.5">
              <Search className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-neutral-900">Quick Search (⌘K / Ctrl+K)</p>
                <p className="text-neutral-500">Jump to any vehicle, buyer, or seller.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Camera className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-neutral-900">Snap Photos</p>
                <p className="text-neutral-500">Attach vehicle photos, bills, and payment screenshots.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Wallet className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-neutral-900">Branch Filter</p>
                <p className="text-neutral-500">Switch Kannur, Malappuram, or All Branches in the top bar.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-neutral-900">Profit Rules</p>
                <p className="text-neutral-500">Configure branch profit splits in Settings before finalizing sales.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
