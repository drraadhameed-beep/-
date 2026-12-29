import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpenText } from 'lucide-react';
import { ArchiveView } from './components/ArchiveView';
import { CollationStudio } from './components/CollationStudio';
import { TranscriptionStudio } from './components/TranscriptionStudio';
import { VerificationStudio } from './components/VerificationStudio';
import { HERO_ARCHIVE_IMAGE, SAMPLE_PLATES } from './data/samples';
import type {
  ActiveTab,
  ArchiveEntry,
  CollationResult,
  TranscriptionResult,
  VerificationResult,
  WitnessInput,
} from './types/manuscript';
import { deleteArchiveEntry, loadArchive, saveArchiveEntry } from './utils/storage';

const DEFAULT_WITNESSES: WitnessInput[] = [
  { id: 'w-1', label: 'النسخة (ب)', description: '', text: '' },
  { id: 'w-2', label: 'النسخة (ج)', description: '', text: '' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [archive, setArchive] = useState<ArchiveEntry[]>([]);

  // Transcription studio state
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [folioLabel, setFolioLabel] = useState<string>('');
  const [transcriptionResult, setTranscriptionResult] = useState<TranscriptionResult | null>(null);

  // Collation studio state
  const [baseLabel, setBaseLabel] = useState<string>('الأصل (أ)');
  const [baseText, setBaseText] = useState<string>('');
  const [witnesses, setWitnesses] = useState<WitnessInput[]>(DEFAULT_WITNESSES);
  const [collationResult, setCollationResult] = useState<CollationResult | null>(null);

  // Verification studio state
  const [verificationInput, setVerificationInput] = useState<string>('');
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);

  useEffect(() => {
    setArchive(loadArchive());
  }, []);

  const handleSaveArchive = (entry: Omit<ArchiveEntry, 'id' | 'createdAt'>) => {
    const saved = saveArchiveEntry(entry);
    setArchive((prev) => [saved, ...prev]);
  };

  const handleDeleteArchive = (id: string) => {
    setArchive(deleteArchiveEntry(id));
  };

  const handleOpenArchive = (entry: ArchiveEntry) => {
    if (entry.type === 'transcribe') {
      setTranscriptionResult(entry.payload as TranscriptionResult);
      setFolioLabel(entry.title);
      setActiveTab('transcribe');
    } else if (entry.type === 'collate') {
      setCollationResult(entry.payload as CollationResult);
      if (entry.meta?.baseLabel) setBaseLabel(entry.meta.baseLabel);
      setActiveTab('collate');
    } else {
      setVerificationResult(entry.payload as VerificationResult);
      if (entry.meta?.inputText) setVerificationInput(entry.meta.inputText);
      setActiveTab('verify');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartSamplePlate = async (plateId: string) => {
    const plate = SAMPLE_PLATES.find((p) => p.id === plateId);
    if (!plate) return;
    setImagePreview(plate.imageUrl);
    setFolioLabel(plate.folioLabel);
    setTranscriptionResult(null);
    setActiveTab('transcribe');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetWorkspace = () => {
    setImagePreview(null);
    setFolioLabel('');
    setTranscriptionResult(null);
    setBaseLabel('الأصل (أ)');
    setBaseText('');
    setWitnesses([
      { id: 'w-1', label: 'النسخة (ب)', description: '', text: '' },
      { id: 'w-2', label: 'النسخة (ج)', description: '', text: '' },
    ]);
    setCollationResult(null);
    setVerificationInput('');
    setVerificationResult(null);
    setActiveTab('transcribe');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'overview', label: 'الرئيسية' },
    { id: 'transcribe', label: 'التفريغ والوصف' },
    { id: 'collate', label: 'المقابلة والنقد' },
    { id: 'verify', label: 'التوثيق والحواشي' },
    { id: 'archive', label: 'الأرشيف' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E3DDD2]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-manuscript text-2xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            ديوان التحقيق
          </button>

          {/* Zone 2: 4-5 single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b cursor-pointer ${
                    active
                      ? 'text-[#1C1917] border-[#1E3A5F]'
                      : 'text-[#57534E] border-transparent hover:text-[#1C1917] hover:border-[#D6CEBE]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetWorkspace}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152B47] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              مشروع جديد
            </button>
          </div>
        </div>

        {/* Mobile compact nav rail */}
        <nav className="md:hidden border-t border-[#E3DDD2] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b ${
                  active
                    ? 'text-[#1E3A5F] border-[#1E3A5F]'
                    : 'text-[#57534E] border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-12">
        {activeTab === 'overview' && (
          <div className="space-y-16">
            {/* Editorial Archival Hero Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <p className="text-xs font-medium text-[#78716C]">
                  مختبر الكوديكولوجيا · النقد النصي · التحقيق التراثي
                </p>
                <h1
                  style={{ textWrap: 'balance' }}
                  className="font-manuscript text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#1C1917] leading-[1.22]"
                >
                  منهجٌ علمي متكامل لتحقيق المخطوط العربي وفحصه
                </h1>
                <p className="text-base text-[#57534E] leading-[1.85] max-w-xl">
                  بيئة عمل بحثية موحّدة تنقل الصفحة المصوَّرة من التفريغ الحرفي والوصف الكوديكولوجي،
                  إلى المقابلة النقدية بين النسخ، ثم توثيق الأعلام والأماكن والمصطلحات بحواشٍ علمية
                  رصينة مستندة إلى المصادر المعتمدة.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('transcribe')}
                    className="px-6 py-3 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152B47] rounded-md transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    ابدأ تفريغ مخطوط
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('collate')}
                    className="px-4 py-3 text-sm font-medium text-[#1C1917] hover:text-[#1E3A5F] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    المقابلة بين النسخ
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col">
                <div className="flex-1 min-h-[280px] rounded-lg overflow-hidden border border-[#E3DDD2] bg-[#EAE4D9] relative flex items-center justify-center">
                  <img
                    src={HERO_ARCHIVE_IMAGE}
                    alt="مخطوط عربي مفتوح على حامل خشبي في قاعة مطالعه تراثية"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="font-manuscript text-xs text-[#78716C] italic mt-2.5">
                  لوحة استهلالية — قراءة المخطوط وفق ضوابط الوصف المادي وأصول المقابلة والتحقيق.
                </p>
              </div>
            </section>

            {/* Three-Stage Scholarly Workflow */}
            <section className="space-y-6">
              <div className="border-b border-[#E3DDD2] pb-4 flex items-baseline justify-between gap-4">
                <h2 className="font-manuscript text-2xl sm:text-3xl font-bold text-[#1C1917]">
                  مراحل العمل التحقيقي
                </h2>
                <span className="text-xs text-[#78716C]">ثلاث أدوات مترابطة</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('transcribe')}
                  className="text-right bg-white border border-[#E3DDD2] hover:border-[#1E3A5F]/50 rounded-lg p-6 transition-colors flex flex-col justify-between space-y-5 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <span className="text-xs font-mono tabular-nums text-[#78716C]">01</span>
                    <h3 className="font-manuscript text-2xl font-bold text-[#1C1917] group-hover:text-[#1E3A5F] transition-colors">
                      التفريغ والوصف الكوديكولوجي
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      نسخ حرفي للنص المصوّر مع المحافظة على الرسم والضبط، وإعداد بطاقة وصف للخط
                      والمداد وحالة الورق أو الرق والتذهيب والحواشي الهامشية.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#1E3A5F] inline-flex items-center gap-1.5">
                    فتح المختبر
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('collate')}
                  className="text-right bg-white border border-[#E3DDD2] hover:border-[#1E3A5F]/50 rounded-lg p-6 transition-colors flex flex-col justify-between space-y-5 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <span className="text-xs font-mono tabular-nums text-[#78716C]">02</span>
                    <h3 className="font-manuscript text-2xl font-bold text-[#1C1917] group-hover:text-[#1E3A5F] transition-colors">
                      المقابلة والنقد النصي
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      مقارنة دقيقة بين النسخة الأصل وبقية النسخ، ورصد الزيادة والنقص والتصحيف
                      والتحريف في جدول تحليلي، مع اقتراح القراءة الأرجح وحواشي التحقيق.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#1E3A5F] inline-flex items-center gap-1.5">
                    فتح جدول المقابلة
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('verify')}
                  className="text-right bg-white border border-[#E3DDD2] hover:border-[#1E3A5F]/50 rounded-lg p-6 transition-colors flex flex-col justify-between space-y-5 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <span className="text-xs font-mono tabular-nums text-[#78716C]">03</span>
                    <h3 className="font-manuscript text-2xl font-bold text-[#1C1917] group-hover:text-[#1E3A5F] transition-colors">
                      التوثيق وكتابة الحواشي
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      استخراج الأعلام والأماكن والكتب والمصطلحات ومطابقتها مع المراجع التاريخية
                      والجغرافية الموثّقة لإخراج حواشٍ علمية محررة جاهزة للإدراج.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#1E3A5F] inline-flex items-center gap-1.5">
                    فتح وحدة التوثيق
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            </section>

            {/* Sample Manuscript Plates Strip */}
            <section className="space-y-6">
              <div className="border-b border-[#E3DDD2] pb-4 flex items-baseline justify-between gap-4">
                <h2 className="font-manuscript text-2xl sm:text-3xl font-bold text-[#1C1917]">
                  نماذج بصرية جاهزة للفحص
                </h2>
                <span className="text-xs text-[#78716C]">خطوط مشرقية ومغربية</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {SAMPLE_PLATES.map((plate) => (
                  <button
                    key={plate.id}
                    type="button"
                    onClick={() => handleStartSamplePlate(plate.id)}
                    className="text-right bg-white border border-[#E3DDD2] hover:border-[#1E3A5F]/50 rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-12 transition-colors cursor-pointer group"
                  >
                    <div className="sm:col-span-5 bg-[#EAE4D9] h-56 sm:h-auto overflow-hidden flex items-center justify-center">
                      <img
                        src={plate.imageUrl}
                        alt={plate.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <p className="text-xs text-[#78716C]">{plate.folioLabel}</p>
                        <h3 className="font-manuscript text-2xl font-bold text-[#1C1917] group-hover:text-[#1E3A5F] transition-colors">
                          {plate.title}
                        </h3>
                        <p className="text-xs text-[#57534E] leading-relaxed">{plate.subtitle}</p>
                      </div>
                      <span className="text-xs font-medium text-[#1E3A5F] inline-flex items-center gap-1.5">
                        فحص هذه اللوحة
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'transcribe' && (
          <TranscriptionStudio
            result={transcriptionResult}
            imagePreview={imagePreview}
            folioLabel={folioLabel}
            onResultChange={setTranscriptionResult}
            onImageChange={(preview, _mime, label) => {
              setImagePreview(preview);
              setFolioLabel(label);
            }}
            onSaved={(res, label) => {
              handleSaveArchive({
                type: 'transcribe',
                title: label,
                subtitle: res.codicology.scriptType,
                payload: res,
              });
            }}
            onSendToCollation={(text, label) => {
              setBaseLabel(label);
              setBaseText(text);
              setActiveTab('collate');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSendToVerification={(text) => {
              setVerificationInput(text);
              setActiveTab('verify');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'collate' && (
          <CollationStudio
            baseLabel={baseLabel}
            baseText={baseText}
            witnesses={witnesses}
            result={collationResult}
            onBaseLabelChange={setBaseLabel}
            onBaseTextChange={setBaseText}
            onWitnessesChange={setWitnesses}
            onResultChange={setCollationResult}
            onSaved={(res, label) => {
              handleSaveArchive({
                type: 'collate',
                title: `مقابلة: ${label}`,
                subtitle: `${res.variants.length} فروق مرصودة`,
                payload: res,
                meta: { baseLabel: label },
              });
            }}
            onSendToVerification={(text) => {
              setVerificationInput(text);
              setActiveTab('verify');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'verify' && (
          <VerificationStudio
            inputText={verificationInput}
            result={verificationResult}
            onInputTextChange={setVerificationInput}
            onResultChange={setVerificationResult}
            onSaved={(res, title) => {
              handleSaveArchive({
                type: 'verify',
                title,
                subtitle: res.structured
                  ? `${res.entities.length} أعلام ومواضع ومصطلحات`
                  : 'تقرير توثيق نصي',
                payload: res,
                meta: { inputText: verificationInput },
              });
            }}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            entries={archive}
            onOpen={handleOpenArchive}
            onDelete={handleDeleteArchive}
          />
        )}
      </main>

      <footer className="border-t border-[#E3DDD2] mt-16 py-6 no-print">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#78716C]">
          <div className="flex items-center gap-2">
            <BookOpenText className="w-4 h-4 text-[#57534E]" />
            <span>ديوان التحقيق — مختبر الكوديكولوجيا وفقه المخطوطات</span>
          </div>
          <span>تُحفظ السجلات البحثية محلياً في متصفح المستخدم</span>
        </div>
      </footer>
    </div>
  );
}
