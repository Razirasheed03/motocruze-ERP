export function RecentActivity() {
  return (
    <div className="bg-white border border-neutral-100 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-neutral-900 mb-4">
        Recent Activity
      </h3>
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="w-10 h-10 rounded-full bg-neutral-50 flex items-center justify-center mb-3">
          <span className="text-neutral-300 text-lg">·</span>
        </div>
        <p className="text-sm text-neutral-400">No activity yet</p>
        <p className="text-xs text-neutral-300 mt-1">
          Activity will appear here as you add vehicles and transactions.
        </p>
      </div>
    </div>
  );
}
