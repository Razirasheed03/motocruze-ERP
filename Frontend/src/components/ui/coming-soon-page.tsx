'use client';

import { Clock } from 'lucide-react';

interface ComingSoonPageProps {
  title: string;
  description: string;
}

export function ComingSoonPage({ title, description }: ComingSoonPageProps) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
      <div className="bg-white border border-neutral-100 rounded-xl p-12 flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-neutral-50 flex items-center justify-center mb-4">
          <Clock className="w-5 h-5 text-neutral-300" />
        </div>
        <span className="text-xs font-medium text-neutral-300 uppercase tracking-widest mb-2">
          Coming Soon
        </span>
        <p className="text-sm text-neutral-400 max-w-sm">{description}</p>
      </div>
    </div>
  );
}
