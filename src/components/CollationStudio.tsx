import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Plus,
  ScrollText,
  Trash2,
} from 'lucide-react';
import { SAMPLE_COLLATION } from '../data/samples';
import type { CollationResult, VariantCategory, WitnessInput } from '../types/manuscript';
import { downloadTextFile, formatCollationMarkdown } from '../utils/export';

interface CollationStudioProps {
  baseLabel: string;
  baseText: string;
  witnesses: WitnessInput[];
  result: CollationResult | null;
  onBaseLabelChange: (v: string) => void;
  onBaseTextChange: (v: string) => void;
  onWitnessesChange: (w: WitnessInput[]) => void;
  onResultChange: (r: CollationResult | null) => void;
  onSaved: (r: CollationResult, label: string) => void;
  onSendToVerification: (text: string) => void;
}

const ARABIC_LETTERS = ['ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];
const ALL_CATEGORIES: Array<'الكل' | VariantCategory> = [
  'الكل',
  'زيادة',
  'نقص',
  'تصحيف',
  'تحريف',
  'تقديم وتأخير',
  'بدل',
  'ضبط وإعراب',
];

export function CollationStudio({
  baseLabel,
  baseText,
  witnesses,
  result,
  onBaseLabelChange,
  onBaseTextChange,
  onWitnessesChange,
  onResultChange,
  onSaved,
  onSendToVerification,
}: CollationStudioProps) {
  const [contextNotes, setContextNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<'الكل' | VariantCategory>('الكل');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleLoadSample = () => {
    onBaseLabelChange(SAMPLE_COLLATION.baseLabel);
    onBaseTextChange(SAMPLE_COLLATION.baseText);
    onWitnessesChange(SAMPLE_COLLATION.witnesses.map((w) => ({ ...w })));
    setContextNotes(SAMPLE_COLLATION.contextNotes);
    onResultChange(null);
    setError(null);
  };

  const handleAddWitness = () => {
    const nextLetter = ARABIC_LETTERS[witnesses.length] || `${witnesses.length + 1}`;
    onWitnessesChange([
      ...witnesses,
      {
        id: `w-${Date.now()}`,
        label: `النسخة (${nextLetter})`,
        description: '',
        text: '',
      },
    ]);
  };

  const handleRemoveWitness = (id: string) => {
    if (witnesses.length <= 1) return;
    onWitnessesChange(witnesses.filter((w) => w.id !== id));
  };

  const handleUpdateWitness = (id: string, patch: Partial<WitnessInput>) => {
    onWitnessesChange(witnesses.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const handleCollate = async () => {
    if (!baseText.trim()) {
      setError('يرجى إدخال نص النسخة الأصل.');
      return;
    }
    const filledWitnesses = witnesses.filter((w) => w.text.trim().length > 0);
    if (filledWitnesses.length === 0) {
      setError('يرجى إدخال نص نسخة مقابلة واحدة على الأقل.');
      return;
    }
    setLoading(true);
    setError(null);
    setFilterCategory('الكل');
    try {
      const res = await fetch('/api/manuscript/collate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseLabel: baseLabel.trim() || 'الأصل (أ)',
          baseText: baseText.trim(),
          witnesses: filledWitnesses,
          contextNotes: contextNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إتمام المقابلة النصية.');
      }
      onResultChange(data as CollationResult);
      onSaved(data as CollationResult, baseLabel.trim() || 'مقابلة نسخ');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const filteredVariants = useMemo(() => {
    if (!result) return [];
    if (filterCategory === 'الكل') return result.variants;
    return result.variants.filter((v) => v.category === filterCategory);
  }, [result, filterCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { الكل: result?.variants.length ?? 0 };
    for (const v of result?.variants ?? []) {
      counts[v.category] = (counts[v.category] || 0) + 1;
    }
    return counts;
  }, [result]);

  return (
    <section className="space-y-8">
      <div className="border-b border-[#E3DDD2] pb-6 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#78716C]">ثانياً · النقد النصي وأصول التحقيق</p>
          <h1 className="font-manuscript text-3xl lg:text-4xl font-bold text-[#1C1917] leading-tight">
            المقابلة بين النسخ والترجيح النقدي
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            أدخل نص النسخة المعتمدة كأصل مع النسخ الأخرى لرصد الفروق الجوهرية واللفظية (الزيادة، النقص،
            التصحيف، التحريف، التقديم والتأخير) في جدول مقارنة علمي، واقتراح القراءة الأرجح وحواشي
            التحقيق.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto no-print cursor-pointer"
        >
          تحميل مثال مقابلة (٣ نسخ)
        </button>
      </div>

      {/* Input Grid */}
      <div className="space-y-5 no-print">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Base Copy */}
          <div className="bg-white border border-[#E3DDD2] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-3">
              <div className="flex-1">
                <input
                  type="text"
                  value={baseLabel}
                  onChange={(e) => onBaseLabelChange(e.target.value)}
                  aria-label="اسم النسخة الأصل"
                  className="w-full text-sm font-semibold text-[#1C1917] bg-transparent focus:outline-none"
                />
                <p className="text-xs text-[#78716C] mt-0.5">النسخة الأم المعتمدة للمقابلة</p>
              </div>
              <span className="text-xs font-medium text-[#1E3A5F] shrink-0">الأصل</span>
            </div>
            <textarea
              rows={6}
              value={baseText}
              onChange={(e) => onBaseTextChange(e.target.value)}
              placeholder="ألصق هنا نص النسخة المعتمدة كأصل..."
              className="w-full font-manuscript text-lg leading-[1.9] text-[#1C1917] bg-[#FBF9F5] border border-[#E3DDD2] rounded-md p-3.5 focus:outline-none focus:border-[#1E3A5F] placeholder:font-sans placeholder:text-sm placeholder:text-[#A8A29E]"
            />
          </div>

          {/* Witnesses */}
          <div className="space-y-4">
            {witnesses.map((w, idx) => (
              <div key={w.id} className="bg-white border border-[#E3DDD2] rounded-lg p-5 space-y-3">
                <div className="flex items-start justify-between gap-3 border-b border-[#E3DDD2] pb-2.5">
                  <div className="flex-1 space-y-1">
                    <input
                      type="text"
                      value={w.label}
                      onChange={(e) => handleUpdateWitness(w.id, { label: e.target.value })}
                      aria-label={`اسم النسخة المقابلة ${idx + 1}`}
                      className="w-full text-sm font-semibold text-[#1C1917] bg-transparent focus:outline-none"
                    />
                    <input
                      type="text"
                      value={w.description}
                      onChange={(e) => handleUpdateWitness(w.id, { description: e.target.value })}
                      placeholder="وصف موجز للنسخة (تاريخها، خزانتها، موثوقيتها)..."
                      className="w-full text-xs text-[#78716C] bg-transparent focus:outline-none placeholder:text-[#B5AEA4]"
                    />
                  </div>
                  {witnesses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveWitness(w.id)}
                      title="حذف هذه النسخة"
                      className="p-1.5 text-[#78716C] hover:text-[#8C2D19] hover:bg-[#FBF1EE] rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={w.text}
                  onChange={(e) => handleUpdateWitness(w.id, { text: e.target.value })}
                  placeholder="ألصق هنا نص هذه النسخة المقابلة..."
                  className="w-full font-manuscript text-lg leading-[1.9] text-[#1C1917] bg-[#FBF9F5] border border-[#E3DDD2] rounded-md p-3 focus:outline-none focus:border-[#1E3A5F] placeholder:font-sans placeholder:text-sm placeholder:text-[#A8A29E]"
                />
              </div>
            ))}

            {witnesses.length < 5 && (
              <button
                type="button"
                onClick={handleAddWitness}
                className="w-full py-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-dashed border-[#D6CEBE] hover:border-[#A8A29E] rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                إضافة نسخة مقابلة أخرى
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-4 pt-1">
          <label className="flex-1 space-y-1.5">
            <span className="text-xs font-medium text-[#57534E]">سياق النص أو تنبيهات المحقق (اختياري)</span>
            <input
              type="text"
              value={contextNotes}
              onChange={(e) => setContextNotes(e.target.value)}
              placeholder="مثال: فصل في تاريخ بغداد، الأرجح اعتماد رسم النسخة (ج) في أسماء الأعلام..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E3DDD2] rounded-md text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
            />
          </label>
          <button
            type="button"
            onClick={handleCollate}
            disabled={loading}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152B47] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                جارٍ المقابلة ورصد الفروق...
              </>
            ) : (
              'إجراء المقابلة والنقد النصي'
            )}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md border border-[#8C2D19]/30 bg-[#FBF1EE] text-xs text-[#8C2D19]">
            {error}
          </div>
        )}
      </div>

      {/* Results View */}
      {result && !loading && (
        <div className="space-y-8 pt-4 border-t border-[#E3DDD2]">
          {/* Summary & Editorial Principles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-[#E3DDD2] rounded-lg p-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#1C1917]">التقييم النقدي العام للنسخ</h2>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `collation-report-${Date.now()}.md`,
                      formatCollationMarkdown(result, baseLabel)
                    )
                  }
                  className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] rounded-md flex items-center gap-1.5 whitespace-nowrap no-print cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تصدير التقرير
                </button>
              </div>
              <p className="text-sm leading-relaxed text-[#57534E]">{result.summary}</p>
              {result.editorialPrinciplesApplied.length > 0 && (
                <div className="pt-3 border-t border-[#E3DDD2] space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#1C1917]">
                    القواعد التحقيقية المطبّقة في الترجيح
                  </h3>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {result.editorialPrinciplesApplied.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E3DDD2] rounded-lg p-6 space-y-3">
              <h2 className="text-sm font-semibold text-[#1C1917]">توصيف موثوقية النسخ</h2>
              <div className="divide-y divide-[#E3DDD2]">
                {result.witnessEvaluations.map((ev, i) => (
                  <div key={i} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <p className="text-xs font-semibold text-[#1E3A5F]">{ev.witnessLabel}</p>
                    <p className="text-xs text-[#1C1917] leading-relaxed">{ev.assessment}</p>
                    <p className="text-xs text-[#78716C] leading-relaxed">{ev.notablePatterns}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="bg-white border border-[#E3DDD2] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E3DDD2] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#1C1917]">
                  جدول مقارنة الفروق النصية ({filteredVariants.length})
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  مصنّفة وفق اصطلاحات المحققين مع القراءة الأرجح والتعليل
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-[#EAE4D9]/70 p-1 rounded-md no-print">
                {ALL_CATEGORIES.filter((cat) => (categoryCounts[cat] ?? 0) > 0).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      filterCategory === cat
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat} ({categoryCounts[cat] ?? 0})
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#E3DDD2] bg-[#FBF9F5]/60 text-xs font-semibold text-[#57534E]">
                    <th className="py-3 px-4 w-10">#</th>
                    <th className="py-3 px-4 min-w-[140px]">الموضع والنوع</th>
                    <th className="py-3 px-4 min-w-[160px]">قراءة الأصل</th>
                    <th className="py-3 px-4 min-w-[200px]">النسخ الأخرى</th>
                    <th className="py-3 px-4 min-w-[160px]">القراءة الأرجح</th>
                    <th className="py-3 px-4 min-w-[260px]">التعليل وحاشية التحقيق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD2] text-sm align-top">
                  {filteredVariants.map((v) => {
                    const severityColor =
                      v.severity === 'جوهري'
                        ? 'text-[#8C2D19]'
                        : v.severity === 'لفظي'
                          ? 'text-[#1E3A5F]'
                          : 'text-[#78716C]';
                    return (
                      <tr key={v.index} className="hover:bg-[#FBF9F5]/60 transition-colors">
                        <td className="py-4 px-4 text-xs tabular-nums text-[#78716C]">
                          {v.index}
                        </td>
                        <td className="py-4 px-4 space-y-1">
                          <div className="text-xs font-semibold text-[#1C1917]">{v.location}</div>
                          <div className="text-xs text-[#78716C]">
                            <span className={severityColor}>{v.category}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{v.severity}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 font-manuscript text-base text-[#1C1917]">
                          {v.baseReading}
                        </td>
                        <td className="py-4 px-4 space-y-1.5">
                          {v.witnessReadings.map((wr, idx) => (
                            <div key={idx} className="text-xs leading-relaxed">
                              <span className="font-semibold text-[#57534E]">
                                {wr.witnessLabel}:
                              </span>{' '}
                              <span className="font-manuscript text-base text-[#1C1917]">
                                {wr.reading}
                              </span>
                            </div>
                          ))}
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-manuscript text-base font-bold text-[#1E3A5F]">
                            {v.recommendedReading}
                          </span>
                        </td>
                        <td className="py-4 px-4 space-y-2">
                          <p className="text-xs text-[#57534E] leading-relaxed">{v.reasoning}</p>
                          <div className="pt-1.5 border-t border-[#E3DDD2]/70 flex items-start justify-between gap-2">
                            <p className="text-xs text-[#1C1917] leading-relaxed">
                              <span className="text-[#78716C]">الحاشية: </span>
                              {v.apparatusLine}
                            </p>
                            <button
                              type="button"
                              onClick={() => copyText(v.apparatusLine, `fn-${v.index}`)}
                              title="نسخ الحاشية"
                              className="p-1 text-[#78716C] hover:text-[#1C1917] shrink-0 no-print cursor-pointer"
                            >
                              {copiedId === `fn-${v.index}` ? (
                                <Check className="w-3.5 h-3.5 text-[#1E3A5F]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Reconstructed Critical Text */}
          <div className="bg-white border border-[#E3DDD2] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E3DDD2] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#1C1917]">
                  النص المحقق المقترح وفق القراءات الأرجح
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  متضمناً إشارات الإحالة إلى جهاز التحقيق أعلاه
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => copyText(result.reconstructedText, 'reconstructed')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] bg-white rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {copiedId === 'reconstructed' ? (
                    <Check className="w-3.5 h-3.5 text-[#1E3A5F]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'reconstructed' ? 'تم النسخ' : 'نسخ النص'}
                </button>
                <button
                  type="button"
                  onClick={() => onSendToVerification(result.reconstructedText)}
                  className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  إرسال إلى التوثيق والحواشي
                </button>
              </div>
            </div>
            <div className="p-6 lg:p-8 max-w-4xl">
              <p className="font-manuscript text-xl lg:text-[23px] leading-[2.2] text-[#1C1917] whitespace-pre-wrap">
                {result.reconstructedText}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
