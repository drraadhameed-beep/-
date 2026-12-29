import { useMemo, useState } from 'react';
import { ArrowUpLeft, Trash2 } from 'lucide-react';
import type { ArchiveEntry } from '../types/manuscript';

interface ArchiveViewProps {
  entries: ArchiveEntry[];
  onOpen: (entry: ArchiveEntry) => void;
  onDelete: (id: string) => void;
}

const TYPE_LABELS: Record<ArchiveEntry['type'], string> = {
  transcribe: 'تفريغ ووصف',
  collate: 'مقابلة ونقد',
  verify: 'توثيق وحواشٍ',
};

export function ArchiveView({ entries, onOpen, onDelete }: ArchiveViewProps) {
  const [filter, setFilter] = useState<'all' | ArchiveEntry['type']>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.type === filter);
  }, [entries, filter]);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <section className="space-y-8">
      <div className="border-b border-[#E3DDD2] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#78716C]">السجل المحلي</p>
          <h1 className="font-manuscript text-3xl lg:text-4xl font-bold text-[#1C1917] leading-tight">
            أرشيف التحقيقات السابقة
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            تُحفظ جميع عمليات التفريغ والمقابلة والتوثيق محلياً في متصفحك لتعود إليها وتواصل التحرير
            أو التصدير في أي وقت.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#EAE4D9]/70 p-1 rounded-md self-start sm:self-auto">
          {(['all', 'transcribe', 'collate', 'verify'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === t
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t === 'all' ? 'الكل' : TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D6CEBE] rounded-lg p-12 text-center space-y-2">
          <p className="font-manuscript text-xl text-[#1C1917]">لا توجد سجلات محفوظة بعد</p>
          <p className="text-sm text-[#78716C]">
            ابدأ بتنفيذ تفريغ مخطوط أو مقابلة نسخ أو توثيق أعلام ليُحفظ تلقائياً في هذا الأرشيف.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E3DDD2] rounded-lg divide-y divide-[#E3DDD2]">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FBF9F5]/80 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                  <span className="font-medium text-[#1E3A5F]">{TYPE_LABELS[entry.type]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDate(entry.createdAt)}</span>
                </div>
                <h2 className="text-sm font-semibold text-[#1C1917] truncate">{entry.title}</h2>
                {entry.subtitle && (
                  <p className="text-xs text-[#57534E] line-clamp-1">{entry.subtitle}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpen(entry)}
                  className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  فتح السجل
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  title="حذف السجل"
                  className="p-1.5 text-[#78716C] hover:text-[#8C2D19] hover:bg-[#FBF1EE] rounded transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
