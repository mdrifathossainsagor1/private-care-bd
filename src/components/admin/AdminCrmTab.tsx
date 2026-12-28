import React, { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatBDT, formatShortDate } from '../../utils/security';

export const AdminCrmTab: React.FC = () => {
  const { orders } = useStore();
  const [search, setSearch] = useState('');

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        phone: string;
        name: string;
        district: string;
        orderCount: number;
        totalSpent: number;
        lastOrderAt: string;
        orderIds: string[];
      }
    >();

    for (const o of orders) {
      const existing = map.get(o.customerPhone);
      const validSpend = o.orderStatus !== 'cancelled' ? o.total : 0;
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += validSpend;
        existing.orderIds.push(o.id);
        if (o.createdAt > existing.lastOrderAt) {
          existing.lastOrderAt = o.createdAt;
          existing.name = o.customerName;
          existing.district = o.district;
        }
      } else {
        map.set(o.customerPhone, {
          phone: o.customerPhone,
          name: o.customerName,
          district: o.district,
          orderCount: 1,
          totalSpent: validSpend,
          lastOrderAt: o.createdAt,
          orderIds: [o.id],
        });
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.district.toLowerCase().includes(q),
      )
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders, search]);

  const repeatCount = customers.filter((c) => c.orderCount > 1).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#F6EFEF]">
            গ্রাহক তালিকা (CRM · {customers.length})
          </h1>
          <p className="text-xs text-[#9F8A90] mt-0.5">
            রিপিট কাস্টমার: <span className="font-mono text-[#D8B47A]">{repeatCount}</span> জন
          </p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#9F8A90] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম, মোবাইল বা জেলা খুঁজুন..."
          className="w-full h-10 pl-9 pr-3 text-xs bg-[#181114] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#8F2644]"
        />
      </div>

      <div className="bg-[#181114] border border-[#34252B] rounded-xl overflow-hidden">
        {customers.length === 0 ? (
          <div className="py-12 text-center text-[#9F8A90] text-xs">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            কোনো গ্রাহক পাওয়া যায়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#22181C] text-[#B8A6AC] border-b border-[#34252B]">
                <tr>
                  <th className="py-3 px-4 font-medium">গ্রাহক</th>
                  <th className="py-3 px-4 font-medium">জেলা</th>
                  <th className="py-3 px-4 font-medium">মোট অর্ডার</th>
                  <th className="py-3 px-4 font-medium">মোট খরচ</th>
                  <th className="py-3 px-4 font-medium">সর্বশেষ অর্ডার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#291D22]">
                {customers.map((c) => (
                  <tr key={c.phone} className="hover:bg-[#22181C]/60">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#F6EFEF] flex items-center gap-2">
                        <span>{c.name}</span>
                        {c.orderCount > 1 && (
                          <span className="text-[10px] font-medium text-[#D8B47A]">
                            · রিপিট কাস্টমার
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#9F8A90] tabular-nums">
                        {c.phone}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#D4C3C7]">{c.district}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#F6EFEF]">
                      {c.orderCount}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#5CC899]">
                      {formatBDT(c.totalSpent)}
                    </td>
                    <td className="py-3 px-4 text-[#9F8A90] whitespace-nowrap">
                      {formatShortDate(c.lastOrderAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
