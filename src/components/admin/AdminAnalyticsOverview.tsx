import React, { useMemo } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import { Order, Product } from '../../types';
import { formatBDT } from '../../utils/security';

interface AdminAnalyticsOverviewProps {
  orders: Order[];
  products: Product[];
  onRestock: (id: string, delta: number, note?: string) => void;
}

export const AdminAnalyticsOverview: React.FC<AdminAnalyticsOverviewProps> = ({
  orders,
  products,
  onRestock,
}) => {
  const dailyRevenue = useMemo(() => {
    const days: { key: string; label: string; amount: number; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      days.push({ key, label, amount: 0, count: 0 });
    }
    for (const o of orders) {
      if (o.orderStatus === 'cancelled') continue;
      const key = o.createdAt.slice(0, 10);
      const bucket = days.find((d) => d.key === key);
      if (bucket) {
        bucket.amount += o.total;
        bucket.count += 1;
      }
    }
    return days;
  }, [orders]);

  const maxAmount = Math.max(1000, ...dailyRevenue.map((d) => d.amount));

  const bestSellers = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of orders) {
      if (o.orderStatus === 'cancelled') continue;
      for (const item of o.items) {
        const cur = map.get(item.productId) || { name: item.productName, qty: 0, revenue: 0 };
        cur.qty += item.quantity;
        cur.revenue += item.price * item.quantity;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.active && p.stock <= 18).sort((a, b) => a.stock - b.stock),
    [products],
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Pure SVG 7-Day Revenue Chart */}
        <div className="lg:col-span-7 bg-[#181114] border border-[#34252B] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#D8B47A]" />
              <h2 className="text-sm font-semibold text-[#F6EFEF]">গত ৭ দিনের বিক্রয় চার্ট</h2>
            </div>
            <span className="text-[11px] font-mono text-[#9F8A90]">BDT</span>
          </div>

          <div className="h-44 flex items-end gap-2 sm:gap-3 pt-4">
            {dailyRevenue.map((d) => {
              const pct = Math.max(6, Math.round((d.amount / maxAmount) * 100));
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                  <span className="font-mono text-[10px] text-[#D8B47A] tabular-nums opacity-80 group-hover:opacity-100">
                    {d.amount > 0 ? `৳${Math.round(d.amount / 1000 * 10) / 10}k` : '0'}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-md transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        background:
                          d.amount > 0
                            ? 'linear-gradient(180deg, #A63356 0%, #5B172C 100%)'
                            : '#291D22',
                      }}
                      title={`${d.label}: ${formatBDT(d.amount)} (${d.count} orders)`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#9F8A90] whitespace-nowrap">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Best Sellers */}
        <div className="lg:col-span-5 bg-[#181114] border border-[#34252B] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#F6EFEF] mb-4">সর্বাধিক বিক্রিত পণ্য</h2>
          {bestSellers.length === 0 ? (
            <p className="text-xs text-[#9F8A90]">এখনো কোনো বিক্রয়ের তথ্য নেই।</p>
          ) : (
            <div className="space-y-3">
              {bestSellers.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#2A1E23] last:border-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="font-mono text-[#D8B47A] font-semibold">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-[#F6EFEF] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#9F8A90]">{item.qty}টি বিক্রি</p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#5CC899] shrink-0">
                    {formatBDT(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Low-Stock Alert Widget */}
      {lowStockProducts.length > 0 && (
        <div className="bg-[#231618] border border-[#5B352D] rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3 text-[#F2BA85]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <h2 className="text-xs sm:text-sm font-semibold">
              লো-স্টক সতর্কতা ({lowStockProducts.length}টি পণ্য)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowStockProducts.map((p) => (
              <div
                key={p.id}
                className="bg-[#181114] border border-[#3B2729] rounded-lg p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#F6EFEF] truncate">{p.name}</p>
                  <p
                    className={`font-mono text-[11px] ${
                      p.stock <= 10 ? 'text-[#F28C9A]' : 'text-[#F2BA85]'
                    }`}
                  >
                    বাকি স্টক: {p.stock}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRestock(p.id, 10, 'লো-স্টক দ্রুত রিস্টক')}
                  className="px-2.5 py-1.5 rounded bg-[#8F2644] hover:bg-[#A62D50] text-white font-mono text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  +10
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
