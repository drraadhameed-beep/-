import { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Loader2 } from 'lucide-react';
import { SAMPLE_VERIFICATION_TEXT } from '../data/samples';
import type { VerificationResult } from '../types/manuscript';
import { downloadTextFile, formatVerificationMarkdown } from '../utils/export';

interface VerificationStudioProps {
  inputText: string;
  result: VerificationResult | null;
  onInputTextChange: (v: string) => void;
  onResultChange: (r: VerificationResult | null) => void;
  onSaved: (r: VerificationResult, title: string) => void;
}

const FOCUS_OPTIONS = ['الأعلام', 'الأماكن', 'المصطلحات', 'الكتب'];

export function VerificationStudio({
  inputText,
  result,
  onInputTextChange,
  onResultChange,
  onSaved,
}: VerificationStudioProps) {
  const [citationStyle, setCitationStyle] = useState<'traditional' | 'academic'>('traditional');
  const [focusAreas, setFocusAreas] = useState<string[]>([...FOCUS_OPTIONS]);
  const [filterCategory, setFilterCategory] = useState<string>('الكل');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleFocus = (area: string) => {
    setFocusAreas((prev) =>
      prev.includes(area)
        ? prev.length > 1
          ? prev.filter((a) => a !== area)
          : prev
        : [...prev, area]
    );
  };

  const handleLoadSample = () => {
    onInputTextChange(SAMPLE_VERIFICATION_TEXT);
    onResultChange(null);
    setError(null);
  };

  const handleVerify = async () => {
    if (!inputText.trim()) {
      setError('يرجى إدخال نص المخطوط المراد استخراج أعلامه وتوثيقه.');
      return;
    }
    setLoading(true);
    setError(null);
    setFilterCategory('الكل');
    try {
      const res = await fetch('/api/manuscript/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText.trim(),
          focusAreas,
          citationStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إتمام التوثيق والتحقق.');
      }
      const typed = data as VerificationResult;
      onResultChange(typed);
      const snippet = inputText.trim().slice(0, 48);
      onSaved(typed, snippet ? `توثيق: ${snippet}...` : 'توثيق وحواشٍ علمية');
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

  const availableCategories = useMemo(() => {
    if (!result || !result.structured) return [];
    const set = new Set<string>();
    for (const e of result.entities) {
      if (e.category) set.add(e.category.trim());
    }
    return ['الكل', ...Array.from(set)];
  }, [result]);

  const filteredEntities = useMemo(() => {
    if (!result || !result.structured) return [];
    if (filterCategory === 'الكل') return result.entities;
    return result.entities.filter((e) => e.category.trim() === filterCategory);
  }, [result, filterCategory]);

  return (
    <section className="space-y-8">
      <div className="border-b border-[#E3DDD2] pb-6 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#78716C]">ثالثاً · التراجم والجغرافيا والمعاجم</p>
          <h1 className="font-manuscript text-3xl lg:text-4xl font-bold text-[#1C1917] leading-tight">
            التوثيق والتحقق وكتابة الحواشي العلمية
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            استخرج أسماء الأعلام، والأماكن والبلدان، والكتب، والمصطلحات التراثية الواردة في النص
            المخطوط، ووثقها بمطابقتها مع المصادر التاريخية والجغرافية المعتمدة عبر البحث الموثّق
            لتحرير حواشٍ علمية رصينة.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto no-print cursor-pointer"
        >
          تحميل نص تراثي تجريبي
        </button>
      </div>

      {/* Input Panel */}
      <div className="bg-white border border-[#E3DDD2] rounded-lg p-6 space-y-5 no-print">
        <label className="block space-y-2">
          <span className="text-xs font-semibold text-[#1C1917]">نص المخطوط أو المقطع المحقق</span>
          <textarea
            rows={6}
            value={inputText}
            onChange={(e) => onInputTextChange(e.target.value)}
            placeholder="ألصق هنا النص المفرّغ أو المقطع المحقق لاستخراج الأعلام والأماكن والمصطلحات وتوثيقها..."
            className="w-full font-manuscript text-xl leading-[2] text-[#1C1917] bg-[#FBF9F5] border border-[#E3DDD2] rounded-md p-4 focus:outline-none focus:border-[#1E3A5F] placeholder:font-sans placeholder:text-sm placeholder:text-[#A8A29E]"
          />
        </label>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1 border-t border-[#E3DDD2]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#78716C]">الفئات:</span>
              <div className="flex flex-wrap items-center gap-1">
                {FOCUS_OPTIONS.map((area) => {
                  const active = focusAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleFocus(area)}
                      className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#EEF2F7] border-[#1E3A5F]/40 text-[#1E3A5F]'
                          : 'bg-white border-[#E3DDD2] text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#78716C]">أسلوب الحاشية:</span>
              <div className="flex items-center gap-1 bg-[#EAE4D9]/70 p-1 rounded-md">
                <button
                  type="button"
                  onClick={() => setCitationStyle('traditional')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    citationStyle === 'traditional'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  تحقيقي تراثي
                </button>
                <button
                  type="button"
                  onClick={() => setCitationStyle('academic')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    citationStyle === 'academic'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  أكاديمي حديث
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            disabled={loading}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152B47] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                جارٍ البحث والتوثيق المرجعي...
              </>
            ) : (
              'استخراج وتوثيق الحواشي'
            )}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md border border-[#8C2D19]/30 bg-[#FBF1EE] text-xs text-[#8C2D19]">
            {error}
          </div>
        )}
      </div>

      {/* Results */}
      {result && !loading && (
        <div className="space-y-8">
          {result.structured ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E3DDD2] pb-4">
                <div className="space-y-1 max-w-3xl">
                  <h2 className="text-sm font-semibold text-[#1C1917]">
                    فهرس التوثيق العلمي ({filteredEntities.length})
                  </h2>
                  {result.overview && (
                    <p className="text-xs text-[#57534E] leading-relaxed">{result.overview}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  {availableCategories.length > 2 && (
                    <div className="flex items-center gap-1 bg-[#EAE4D9]/70 p-1 rounded-md">
                      {availableCategories.map((cat) => (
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
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `verification-footnotes-${Date.now()}.md`,
                        formatVerificationMarkdown(result)
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] bg-white rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تصدير
                  </button>
                </div>
              </div>

              {/* Entities Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredEntities.map((entity) => (
                  <article
                    key={`${entity.index}-${entity.term}`}
                    className="bg-white border border-[#E3DDD2] rounded-lg p-6 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-3 border-b border-[#E3DDD2] pb-3">
                        <div className="space-y-0.5">
                          <h3 className="font-manuscript text-2xl font-bold text-[#1C1917]">
                            <span className="text-sm font-sans font-medium text-[#78716C] tabular-nums ml-2">
                              {entity.index}.
                            </span>
                            {entity.term}
                          </h3>
                          <p className="text-xs text-[#78716C]">
                            <span>{entity.category}</span>
                            {entity.vocalization && entity.vocalization !== entity.term && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-manuscript text-sm text-[#57534E]">
                                  {entity.vocalization}
                                </span>
                              </>
                            )}
                            {entity.datesOrRegion && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{entity.datesOrRegion}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[#1C1917]">{entity.definition}</p>

                      {entity.primarySources.length > 0 && (
                        <div className="space-y-1">
                          <h4 className="text-xs font-semibold text-[#57534E]">المصادر المعتمدة</h4>
                          <ul className="text-xs text-[#57534E] space-y-1 leading-relaxed">
                            {entity.primarySources.map((src, i) => (
                              <li key={i}>• {src}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {entity.verificationNote && (
                        <p className="text-xs text-[#8C2D19] leading-relaxed">
                          تنبيه تحقيقي: {entity.verificationNote}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E3DDD2] flex items-start justify-between gap-3">
                      <p className="font-manuscript text-base leading-relaxed text-[#57534E]">
                        {entity.footnoteDraft}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText(entity.footnoteDraft, `ent-${entity.index}`)}
                        title="نسخ الحاشية"
                        className="p-1.5 text-[#78716C] hover:text-[#1C1917] border border-[#E3DDD2] rounded shrink-0 no-print cursor-pointer"
                      >
                        {copiedId === `ent-${entity.index}` ? (
                          <Check className="w-3.5 h-3.5 text-[#1E3A5F]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Compiled Footnotes */}
              {result.compiledFootnotes && (
                <div className="bg-white border border-[#E3DDD2] rounded-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#E3DDD2] bg-[#FBF9F5] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#1C1917]">
                        مسودة الحواشي العلمية المجمّعة
                      </h2>
                      <p className="text-xs text-[#78716C] mt-0.5">
                        جاهزة للنسخ والإدراج المباشر في ذيل التحقيق
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(result.compiledFootnotes, 'compiled')}
                      className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md flex items-center gap-1.5 whitespace-nowrap no-print cursor-pointer"
                    >
                      {copiedId === 'compiled' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === 'compiled' ? 'تم النسخ' : 'نسخ جميع الحواشي'}
                    </button>
                  </div>
                  <div className="p-6 lg:p-8 max-w-4xl">
                    <pre className="font-manuscript text-lg leading-[2.05] text-[#1C1917] whitespace-pre-wrap font-normal">
                      {result.compiledFootnotes}
                    </pre>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white border border-[#E3DDD2] rounded-lg p-6 lg:p-8 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-3">
                <h2 className="text-sm font-semibold text-[#1C1917]">نتائج التوثيق والتحقق</h2>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `verification-${Date.now()}.md`,
                      formatVerificationMarkdown(result)
                    )
                  }
                  className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] border border-[#E3DDD2] rounded-md flex items-center gap-1.5 no-print cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تصدير
                </button>
              </div>
              <div className="font-manuscript text-lg leading-[2.05] text-[#1C1917] whitespace-pre-wrap max-w-4xl">
                {result.rawMarkdown}
              </div>
            </div>
          )}

          {/* Grounded Web Sources */}
          {result.sources.length > 0 && (
            <div className="bg-[#F4F0E8]/70 border border-[#E3DDD2] rounded-lg p-6 space-y-3">
              <h3 className="text-xs font-semibold text-[#1C1917]">
                المصادر الإلكترونية المستند إليها في التحقق ({result.sources.length})
              </h3>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
                {result.sources.map((src) => (
                  <li key={src.url} className="min-w-0">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#1E3A5F] hover:underline max-w-full"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
