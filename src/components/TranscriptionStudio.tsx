import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileImage,
  GitCompareArrows,
  Loader2,
  RotateCcw,
  RotateCw,
  ScrollText,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SAMPLE_PLATES } from '../data/samples';
import type { TranscriptionResult } from '../types/manuscript';
import { downloadTextFile, formatTranscriptionMarkdown } from '../utils/export';

interface TranscriptionStudioProps {
  result: TranscriptionResult | null;
  imagePreview: string | null;
  folioLabel: string;
  onResultChange: (res: TranscriptionResult | null) => void;
  onImageChange: (preview: string | null, mimeType: string, label: string, notes?: string) => void;
  onSaved: (res: TranscriptionResult, label: string) => void;
  onSendToCollation: (text: string, label: string) => void;
  onSendToVerification: (text: string) => void;
}

export function TranscriptionStudio({
  result,
  imagePreview,
  folioLabel,
  onResultChange,
  onImageChange,
  onSaved,
  onSendToCollation,
  onSendToVerification,
}: TranscriptionStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [notes, setNotes] = useState<string>('');
  const [localLabel, setLocalLabel] = useState<string>(folioLabel);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isEditingText, setIsEditingText] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  const [dragActive, setDragActive] = useState<boolean>(false);

  useEffect(() => {
    setLocalLabel(folioLabel);
  }, [folioLabel]);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة (JPEG أو PNG أو WebP).');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (dataUrl) {
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        setMimeType(file.type);
        setLocalLabel(cleanName);
        setZoom(1);
        setRotation(0);
        onImageChange(dataUrl, file.type, cleanName);
        onResultChange(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = async (plateId: string) => {
    const plate = SAMPLE_PLATES.find((p) => p.id === plateId);
    if (!plate) return;
    setError(null);
    setLoading(false);
    try {
      const resp = await fetch(plate.imageUrl);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : plate.imageUrl;
        setMimeType(blob.type || 'image/jpeg');
        setLocalLabel(plate.folioLabel);
        setNotes(plate.notes);
        setZoom(1);
        setRotation(0);
        onImageChange(dataUrl, blob.type || 'image/jpeg', plate.folioLabel, plate.notes);
        onResultChange(null);
      };
      reader.readAsDataURL(blob);
    } catch {
      setError('تعذر تحميل اللوحة النموذجية. يرجى رفع صورة من جهازك.');
    }
  };

  const handleAnalyze = async () => {
    if (!imagePreview) {
      setError('يرجى إرفاق صورة المخطوط أو اختيار إحدى اللوحات النموذجية أولاً.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let base64Payload = imagePreview;
      let resolvedMime = mimeType;
      if (!imagePreview.startsWith('data:')) {
        const imgResp = await fetch(imagePreview);
        const blob = await imgResp.blob();
        resolvedMime = blob.type || 'image/jpeg';
        base64Payload = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
      }

      const res = await fetch('/api/manuscript/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Payload,
          mimeType: resolvedMime,
          notes: notes.trim(),
          folioLabel: localLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إتمام التفريغ والوصف.');
      }
      onResultChange(data as TranscriptionResult);
      onSaved(data as TranscriptionResult, localLabel.trim() || 'صفحة مخطوطة');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.transcription);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted
    }
  };

  const codicologyRows = result
    ? [
        { label: 'نوع الخط', value: result.codicology.scriptType },
        { label: 'سمات الرسم والإعجام', value: result.codicology.scriptDetails },
        { label: 'المداد والأحبار', value: result.codicology.inkAnalysis },
        { label: 'الحامل المادي', value: result.codicology.supportType },
        { label: 'حالة الورق أو الرق', value: result.codicology.paperCondition },
        { label: 'المسطرة وتنظيم الصفحة', value: result.codicology.layoutAndLines },
        { label: 'التذهيب والجداول والزخارف', value: result.codicology.illuminationAndFrames },
        { label: 'التعليقات الهامشية والطرر', value: result.codicology.marginaliaFeatures },
        { label: 'التعقيبة والتملكات والأختام', value: result.codicology.catchwordsAndMarks },
        { label: 'التقدير الزمني للنسخ', value: result.codicology.estimatedEra },
      ]
    : [];

  return (
    <section className="space-y-8">
      <div className="border-b border-[#E3DDD2] pb-6 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#78716C]">أولاً · الكوديكولوجيا والباليوغرافيا</p>
          <h1 className="font-manuscript text-3xl lg:text-4xl font-bold text-[#1C1917] leading-tight">
            التفريغ الحرفي والوصف الكوديكولوجي
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            أرفق صورة وجه أو ظهر الورقة المخطوطة لاستخراج النص بضبطه الإملائي والنحوي، مع بطاقة وصف مادي
            تشمل نوع الخط، والمداد، وحالة الورق أو الرق، والتذهيب، والحواشي الهامشية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {SAMPLE_PLATES.map((plate) => (
            <button
              key={plate.id}
              type="button"
              onClick={() => handleLoadSample(plate.id)}
              className="px-3 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              معاينة: {plate.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column (in RTL): Manuscript Plate Viewer & Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`relative rounded-lg border transition-colors overflow-hidden bg-[#F4F0E8] ${
              dragActive ? 'border-[#1E3A5F] bg-[#EEF2F7]/60' : 'border-[#E3DDD2]'
            }`}
          >
            {imagePreview ? (
              <>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E3DDD2] bg-[#FBF9F5] no-print">
                  <span className="text-xs text-[#57534E] truncate max-w-[55%]">
                    {localLabel || 'صورة مخطوط'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                      title="تصغير"
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4D9] rounded transition-colors cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-xs tabular-nums text-[#78716C] min-w-[3rem] text-center">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                      title="تكبير"
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4D9] rounded transition-colors cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      title="تدوير لقراءة الحواشي المائلة"
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4D9] rounded transition-colors cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setRotation(0);
                      }}
                      title="إعادة ضبط العرض"
                      className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4D9] rounded transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="h-[460px] overflow-auto flex items-center justify-center p-4 bg-[#EAE4D9]/55">
                  <img
                    src={imagePreview}
                    alt={localLabel || 'صورة صفحة مخطوط'}
                    referrerPolicy="no-referrer"
                    style={{
                      transform: `scale(${zoom}) rotate(${rotation}deg)`,
                      transformOrigin: 'center center',
                    }}
                    className="max-h-full max-w-full object-contain transition-transform duration-200 rounded-sm shadow-sm"
                  />
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-[360px] flex flex-col items-center justify-center p-8 text-center space-y-3 hover:bg-[#EFEAE0] transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full border border-[#D4CCC0] bg-[#FBF9F5] flex items-center justify-center text-[#57534E]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#1C1917]">
                    اسحب صورة الورقة المخطوطة هنا أو اضغط للرفع
                  </p>
                  <p className="text-xs text-[#78716C]">
                    يدعم صور المخطوطات بصيغة JPEG · PNG · WebP عالية الدقة
                  </p>
                </div>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />

          <div className="space-y-3 no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#57534E]">رقم الورقة / اللوحة</span>
                <input
                  type="text"
                  value={localLabel}
                  onChange={(e) => setLocalLabel(e.target.value)}
                  placeholder="مثال: ورقة ١٢ وجه (أ)"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E3DDD2] rounded-md text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1E3A5F]"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E3DDD2] hover:bg-[#F4F0E8] rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-[#57534E]" />
                  {imagePreview ? 'تغيير الصورة' : 'اختيار صورة من الجهاز'}
                </button>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#57534E]">ملاحظات الباحث (اختياري)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: مخطوط من خزانة فاس، يرجى الانتباه للتعليقات في الهامش الأيمن..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#E3DDD2] rounded-md text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1E3A5F] resize-none"
              />
            </label>

            {error && (
              <div className="p-3 rounded-md border border-[#8C2D19]/30 bg-[#FBF1EE] text-xs text-[#8C2D19] leading-relaxed">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={loading || !imagePreview}
              className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152B47] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  جارٍ التفريغ والفحص الكوديكولوجي...
                </>
              ) : (
                'تنفيذ التفريغ والوصف الكوديكولوجي'
              )}
            </button>
          </div>
        </div>

        {/* Left Column (in RTL): Scholarly Output Sheet */}
        <div className="lg:col-span-7 space-y-8">
          {!result && !loading && (
            <div className="border border-dashed border-[#D6CEBE] rounded-lg p-10 text-center space-y-3 bg-white/60">
              <p className="font-manuscript text-xl text-[#1C1917]">
                سجلّ التفريغ والبطاقة الكوديكولوجية
              </p>
              <p className="text-sm text-[#78716C] max-w-md mx-auto leading-relaxed">
                ستظهر هنا نتيجة النسخ الحرفي للمخطوط بضبطه الأصلي، متبوعة بتقرير الوصف المادي الكامل
                ورصد الحواشي والمداد ومواضع الغموض.
              </p>
            </div>
          )}

          {loading && (
            <div className="border border-[#E3DDD2] rounded-lg p-10 bg-white space-y-5 animate-pulse">
              <div className="h-4 w-40 bg-[#EAE4D9] rounded" />
              <div className="space-y-3">
                <div className="h-5 w-full bg-[#F4F0E8] rounded" />
                <div className="h-5 w-11/12 bg-[#F4F0E8] rounded" />
                <div className="h-5 w-4/5 bg-[#F4F0E8] rounded" />
              </div>
              <div className="border-t border-[#E3DDD2] pt-5 space-y-3">
                <div className="h-4 w-32 bg-[#EAE4D9] rounded" />
                <div className="h-4 w-full bg-[#F4F0E8] rounded" />
                <div className="h-4 w-5/6 bg-[#F4F0E8] rounded" />
              </div>
            </div>
          )}

          {result && !loading && (
            <>
              {/* Transcription Reading Sheet */}
              <div className="bg-white border border-[#E3DDD2] rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E3DDD2] flex flex-wrap items-center justify-between gap-3 bg-[#FBF9F5]">
                  <div>
                    <h2 className="text-sm font-semibold text-[#1C1917]">النص المفرّغ من الأصل</h2>
                    <p className="text-xs text-[#78716C] mt-0.5">{result.scriptConfidenceNote}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => setIsEditingText((v) => !v)}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isEditingText ? 'إنهاء التحرير' : 'تحرير النص'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] bg-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#1E3A5F]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'تم النسخ' : 'نسخ'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `transcription-${Date.now()}.md`,
                          formatTranscriptionMarkdown(result, localLabel)
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E3DDD2] bg-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      تصدير
                    </button>
                  </div>
                </div>

                <div className="p-6 lg:p-8">
                  {isEditingText ? (
                    <textarea
                      rows={10}
                      value={result.transcription}
                      onChange={(e) => onResultChange({ ...result, transcription: e.target.value })}
                      className="w-full font-manuscript text-xl leading-[2.1] text-[#1C1917] bg-[#FBF9F5] border border-[#E3DDD2] rounded-md p-4 focus:outline-none focus:border-[#1E3A5F]"
                    />
                  ) : (
                    <p className="font-manuscript text-xl lg:text-[22px] leading-[2.15] text-[#1C1917] whitespace-pre-wrap">
                      {result.transcription}
                    </p>
                  )}

                  {(result.marginaliaTranscription || result.rubricationNotes) && (
                    <div className="mt-6 pt-6 border-t border-[#E3DDD2] grid grid-cols-1 md:grid-cols-2 gap-6">
                      {result.marginaliaTranscription && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-semibold text-[#1C1917]">
                            الحواشي والطرر والتعقيبة
                          </h3>
                          <p className="font-manuscript text-base leading-relaxed text-[#57534E] whitespace-pre-wrap">
                            {result.marginaliaTranscription}
                          </p>
                        </div>
                      )}
                      {result.rubricationNotes && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-semibold text-[#8C2D19]">
                            رصد التحمير والمداد المغاير
                          </h3>
                          <p className="text-sm leading-relaxed text-[#57534E] whitespace-pre-wrap">
                            {result.rubricationNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Workflow Handoff Actions */}
                  <div className="mt-6 pt-5 border-t border-[#E3DDD2] flex flex-wrap items-center gap-3 no-print">
                    <span className="text-xs text-[#78716C]">الانتقال بالنص إلى:</span>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToCollation(result.transcription, localLabel || 'الأصل المفرّغ')
                      }
                      className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <GitCompareArrows className="w-3.5 h-3.5" />
                      المقابلة والنقد النصي
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToVerification(result.transcription)}
                      className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF2F7] hover:bg-[#E1E8F0] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <ScrollText className="w-3.5 h-3.5" />
                      استخراج الأعلام والتوثيق
                    </button>
                  </div>
                </div>
              </div>

              {/* Museum Accession Codicology Table */}
              <div className="bg-white border border-[#E3DDD2] rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E3DDD2] bg-[#FBF9F5]">
                  <h2 className="text-sm font-semibold text-[#1C1917]">
                    البطاقة الكوديكولوجية الشاملة
                  </h2>
                  <p className="text-xs text-[#78716C] mt-0.5">
                    وصف الخط والمداد والحامل المادي والزخرفة ومكوّنات الصفحة
                  </p>
                </div>
                <dl className="divide-y divide-[#E3DDD2]">
                  {codicologyRows.map((row) => (
                    <div
                      key={row.label}
                      className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
                    >
                      <dt className="sm:col-span-4 text-xs font-semibold text-[#57534E]">
                        {row.label}
                      </dt>
                      <dd className="sm:col-span-8 text-sm text-[#1C1917] leading-relaxed">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Uncertain Readings & Paleographic Observations */}
              {(result.uncertainReadings.length > 0 ||
                result.paleographicObservations.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {result.uncertainReadings.length > 0 && (
                    <div className="bg-white border border-[#E3DDD2] rounded-lg p-5 space-y-3">
                      <h3 className="text-xs font-semibold text-[#8C2D19]">
                        مواضع الغموض أو الطمس ({result.uncertainReadings.length})
                      </h3>
                      <ul className="divide-y divide-[#E3DDD2]">
                        {result.uncertainReadings.map((u, idx) => (
                          <li key={`${u.location}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#1C1917]">
                                {u.location}
                              </span>
                              <span className="font-manuscript text-sm text-[#8C2D19]">
                                {u.reading}
                              </span>
                            </div>
                            <p className="text-xs text-[#78716C] leading-relaxed">{u.reason}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.paleographicObservations.length > 0 && (
                    <div className="bg-white border border-[#E3DDD2] rounded-lg p-5 space-y-3">
                      <h3 className="text-xs font-semibold text-[#1C1917]">
                        ملاحظات باليوغرافية إضافية
                      </h3>
                      <ul className="space-y-2.5 text-sm text-[#57534E] leading-relaxed">
                        {result.paleographicObservations.map((obs, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="text-[#78716C] tabular-nums shrink-0">{idx + 1}.</span>
                            <span>{obs}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
