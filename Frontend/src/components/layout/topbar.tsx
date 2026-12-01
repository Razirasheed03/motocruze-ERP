'use client';

import { Menu, ChevronDown } from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';
import { useBranches } from '@/hooks/use-branches';
import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { CommandSearch } from './command-search';

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const { branches, activeBranch, setActiveBranch } = useBranches();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="sticky top-0 z-10 bg-white border-b border-neutral-100 h-14 flex items-center px-4 gap-4">
      {/* Mobile menu toggle */}
      <button
        onClick={onMenuClick}
        className="lg:hidden p-2 text-neutral-500 hover:text-neutral-900"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Branch selector */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-neutral-400 hidden sm:block">Branch:</span>
        <select
          value={activeBranch}
          onChange={(e) => setActiveBranch(e.target.value)}
          className="text-sm text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-neutral-300"
        >
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Quick Search (Cmd+K) */}
      <CommandSearch />

      {/* User profile dropdown */}
      {user && (
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2 text-sm text-neutral-700 hover:text-neutral-900 py-1 px-2 rounded-md hover:bg-neutral-50"
          >
            {user.profileImage ? (
              <Image
                src={user.profileImage}
                alt={user.name}
                width={28}
                height={28}
                className="rounded-full object-cover"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-neutral-200 flex items-center justify-center text-xs font-medium text-neutral-600">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="hidden sm:block font-medium">{user.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-1 w-52 bg-white border border-neutral-100 rounded-lg shadow-md py-1 z-50">
              <div className="px-3 py-2 border-b border-neutral-100">
                <p className="text-sm font-medium text-neutral-900">{user.name}</p>
                <p className="text-xs text-neutral-400 truncate">{user.email}</p>
              </div>
              <button
                onClick={() => void logout()}
                className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
