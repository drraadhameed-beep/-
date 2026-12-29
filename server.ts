import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيأ في بيئة الخادم. يرجى التحقق من لوحة Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return {
      status: 400,
      message: 'مفتاح واجهة برمجة التطبيقات غير صالح. يرجى التحقق منه في لوحة Settings > Secrets.',
    };
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message: 'تم رفض الصلاحية من خدمة الذكاء الاصطناعي. يرجى مراجعة إعدادات المفتاح في Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'تم بلوغ حد الحصة المؤقت. يرجى المحاولة بعد قليل أو ترقية الخطة في Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'حدث خطأ غير متوقع أثناء معالجة المخطوط.',
  };
}

function extractJsonBlock(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return trimmed;
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return null;
}

function extractCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: ann.title || ann.url,
              });
            }
          }
        }
      }
    }
  }
  return sources;
}

const TRANSCRIBE_SCHEMA = {
  type: 'object',
  properties: {
    transcription: {
      type: 'string',
      description: 'النص المفرّغ حرفياً سطراً بسطر مع المحافظة على الرسم العثماني أو الإملائي للأصل والرموز التوضيحية بين معقوفتين عند الطمس أو الغموض.',
    },
    marginaliaTranscription: {
      type: 'string',
      description: 'تفريغ الحواشي والتعليقات الهامشية والطرر والتصحيحات والتعقيبة إن وجدت.',
    },
    rubricationNotes: {
      type: 'string',
      description: 'رصد العناوين والكلمات المكتوبة بالمداد الأحمر أو بلون مغاير أو بماء الذهب.',
    },
    scriptConfidenceNote: {
      type: 'string',
      description: 'ملاحظة علمية أمينة عن درجة وضوح الخط ومدى مقروئية الصفحة.',
    },
    codicology: {
      type: 'object',
      properties: {
        scriptType: { type: 'string', description: 'نوع الخط (نسخي، كوفي، مغربي، تعليق، ثلث، رقعة، إلخ).' },
        scriptDetails: { type: 'string', description: 'سمات رسم الحروف، الإعجام، الشكل والحركات، وضبط الهمزات.' },
        inkAnalysis: { type: 'string', description: 'تحديد نوع المداد ولونه وتوزيعه (حبر حدادي أسود، بني، أحمر مغرة، ذهب).' },
        supportType: { type: 'string', description: 'الحامل المادي للكتابة (ورق مشرقي/بلدي/أوروبي ذو خطوط تسديد، أو رق، إلخ).' },
        paperCondition: { type: 'string', description: 'الحالة المادية للورقة أو الرق: الاصفرار، التآكل، الثقوب، بقع الرطوبة أو الحموضة، الترميم.' },
        layoutAndLines: { type: 'string', description: 'المسطرة، عدد الأسطر الظاهرة، تناسق الهوامش، نظام الجداول أو الأطر.' },
        illuminationAndFrames: { type: 'string', description: 'التذهيب، الجداول الزرقاء والذهبية، فواصل الآيات أو الفقرات، الشرافات.' },
        marginaliaFeatures: { type: 'string', description: 'طبيعة التعليقات الهامشية ومواضعها واتجاهاتها وتوقيعات القراء أو المقابلة.' },
        catchwordsAndMarks: { type: 'string', description: 'التعقيبة (الرابطة أسفل الصفحة)، الأختام، التملكات، الوقفيات، أو أرقام الأوراق.' },
        estimatedEra: { type: 'string', description: 'تقدير زمني تقريبي للنسخ مع بيان المسوغات الباليوغرافية.' },
      },
      required: [
        'scriptType',
        'scriptDetails',
        'inkAnalysis',
        'supportType',
        'paperCondition',
        'layoutAndLines',
        'illuminationAndFrames',
        'marginaliaFeatures',
        'catchwordsAndMarks',
        'estimatedEra',
      ],
    },
    paleographicObservations: {
      type: 'array',
      items: { type: 'string' },
      description: 'ملاحظات إضافية في الباليوغرافيا ورسم المخطوط.',
    },
    uncertainReadings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          location: { type: 'string', description: 'موضع الكلمة (مثل: السطر الرابع، الهامش الأيمن).' },
          reading: { type: 'string', description: 'القراءة المحتملة أو الوصف.' },
          reason: { type: 'string', description: 'سبب الغموض (طمس، إهمال النقط، تداخل حروف، رسم زخرفي غير مقروء).' },
        },
        required: ['location', 'reading', 'reason'],
      },
    },
  },
  required: [
    'transcription',
    'marginaliaTranscription',
    'rubricationNotes',
    'scriptConfidenceNote',
    'codicology',
    'paleographicObservations',
    'uncertainReadings',
  ],
};

const COLLATE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'ملخص نقدي عام للعلاقة بين النسخة الأصل وبقية النسخ ومستوى الاتفاق والاضطراب.',
    },
    reconstructedText: {
      type: 'string',
      description: 'النص المحقق المقترح وفق القراءات الأرجح مع وضع أرقام حواشٍ بين قوسين مثل [1]، [2] في مواضع الفروق الجوهرية.',
    },
    editorialPrinciplesApplied: {
      type: 'array',
      items: { type: 'string' },
      description: 'قواعد النقد النصي وأصول التحقيق المستعملة في الترجيح.',
    },
    witnessEvaluations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          witnessLabel: { type: 'string' },
          assessment: { type: 'string' },
          notablePatterns: { type: 'string' },
        },
        required: ['witnessLabel', 'assessment', 'notablePatterns'],
      },
    },
    variants: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer', description: 'الرقم التسلسلي للفرق.' },
          location: { type: 'string', description: 'موضع الفرق من النص أو الجملة.' },
          category: {
            type: 'string',
            enum: ['زيادة', 'نقص', 'تصحيف', 'تحريف', 'تقديم وتأخير', 'بدل', 'ضبط وإعراب'],
          },
          severity: {
            type: 'string',
            enum: ['جوهري', 'لفظي', 'شكلي'],
          },
          baseReading: { type: 'string', description: 'عبارة النسخة الأصل.' },
          witnessReadings: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                witnessLabel: { type: 'string' },
                reading: { type: 'string' },
              },
              required: ['witnessLabel', 'reading'],
            },
          },
          recommendedReading: { type: 'string', description: 'القراءة الأرجح المقترحة لإثباتها في المتن.' },
          reasoning: { type: 'string', description: 'تعليل الترجيح بناءً على قواعد النقد النصي واللغة والسياق.' },
          apparatusLine: { type: 'string', description: 'صياغة الحاشية المقترحة لجهاز التحقيق أسفل الصفحة بأسلوب المحققين العرب.' },
        },
        required: [
          'index',
          'location',
          'category',
          'severity',
          'baseReading',
          'witnessReadings',
          'recommendedReading',
          'reasoning',
          'apparatusLine',
        ],
      },
    },
  },
  required: [
    'summary',
    'reconstructedText',
    'editorialPrinciplesApplied',
    'witnessEvaluations',
    'variants',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/manuscript/transcribe', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { imageBase64, mimeType, notes, folioLabel } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        notes?: string;
        folioLabel?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'يرجى إرفاق صورة صفحة مخطوطة صالحة للتحليل.' });
        return;
      }

      const safeMime =
        mimeType && /^image\/(jpeg|jpg|png|webp|gif)$/i.test(mimeType)
          ? mimeType.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : mimeType.toLowerCase()
          : 'image/jpeg';

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const systemInstruction = `أنت الآن خبير في الكوديكولوجيا وفقه المخطوطات والباليوغرافيا العربية.
مهمتك تنفيذ الأمر العلمي الآتي بدقة متناهية وأمانة أكاديمية:
"قم بنسخ النص المصور بدقة متناهية، ملتزماً بالضبط الإملائي والنحوي للأصل. بعد التفريغ، قدم وصفاً كوديكولوجياً شاملاً يتضمن: نوع الخط (نسخي، كوفي، مغربي، تعليق، إلخ)، تحديد المداد وحالة الورق أو الرق، مع الإشارة إلى أي سمات مميزة مثل التذهيب أو التعليقات الهامشية أو التعقيبة."

ضوابط الأمانة العلمية:
- لا تختلق كلمات غير مرئية أو غير مقروءة. إذا وجدت طمساً أو خرقاً أو خطاً زخرفياً غير مقروء أو محاكاة بصرية، فاذكر ذلك بأمانة تامة واستعمل [غير واضح] أو [طمس] وسجّله في قائمة uncertainReadings مع بيان السبب.
- فرّق بدقة بين المتن الأساسي والتعليقات الهامشية (الطرر) والتعقيبة أسفل الصفحة.
- استعمل العربية الفصحى العلمية الرصينة ومصطلحات الكوديكولوجيا العربية المعتمدة (المسطرة، التعقيبة، التوريق، الإعجام، الشكل، الحبر الحدادي، الورق المشرقي/الأوروبي، الجدول، الشرافة، التذهيب، الرطوبة، الأرَضة).`;

      const userPrompt = [
        folioLabel ? `معرّف الورقة أو اللوحة: ${folioLabel}` : '',
        notes ? `ملاحظات الباحث المسبقة: ${notes}` : '',
        'حلّل صورة المخطوط المرفقة وفرّغ ما يمكن قراءته بدقة حرفية ثم قدّم الوصف الكوديكولوجي الشامل وفق البنية المطلوبة.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: userPrompt,
          },
        ],
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TRANSCRIBE_SCHEMA,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'لم يعد النموذج بنتيجة قابلة للقراءة. يرجى إعادة المحاولة.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      console.error('transcribe error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/manuscript/collate', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { baseLabel, baseText, witnesses, contextNotes } = req.body as {
        baseLabel?: string;
        baseText?: string;
        witnesses?: Array<{ label: string; description?: string; text: string }>;
        contextNotes?: string;
      };

      if (!baseText || !baseText.trim()) {
        res.status(400).json({ error: 'يرجى إدخال نص النسخة الأصل.' });
        return;
      }

      const validWitnesses = Array.isArray(witnesses)
        ? witnesses.filter((w) => w && typeof w.text === 'string' && w.text.trim().length > 0)
        : [];

      if (validWitnesses.length === 0) {
        res.status(400).json({ error: 'يرجى إضافة نسخة مقابلة واحدة على الأقل.' });
        return;
      }

      const systemInstruction = `أنت محقق مخطوطات عربي خبير بقواعد النقد النصي وأصول التحقيق التراثي (منهج عبد السلام هارون، وصلاح الدين المنجد، وبرجشتراسر).
مهمتك تنفيذ الأمر الآتي بدقة استقصائية:
"بين يديك نسخة معتمدة كأصل ومجموعة من النسخ الأخرى. قارن بينها بدقة، رصد الفروق الجوهرية (الزيادة، النقص، التصحيف، التحريف، التقديم والتأخير، البدل، الضبط والإعراب) في جدول مقارنة، ثم اقترح القراءة الأرجح بناءً على قواعد النقد النصي وأصول التحقيق."

ضوابط العمل:
- لا تفوت أي فرق جوهري أو لفظي مؤثر في المعنى أو الإعراب أو الأعلام.
- التزم بأمانة النصين الحرفية عند نقل قراءة كل نسخة.
- صنف كل فرق ضمن إحدى الفئات الدقيقة: زيادة، نقص، تصحيف، تحريف، تقديم وتأخير، بدل، ضبط وإعراب.
- اذكر في حاشية التحقيق (apparatusLine) الصياغة الرصينة المعتادة لدى المحققين العرب، مثل: «في (ب): كذا»، «سقط من (ج)»، «في الأصل: كذا وهو تصحيف، والمثبت من (ب) و(ج)».
- أعد صياغة النص المحقق المقترح في حقل reconstructedText متضمناً أرقام الحواشي [1]، [2] المطابقة للفهرس.`;

      const witnessBlock = validWitnesses
        .map(
          (w, idx) =>
            `--- النسخة المقابلة ${idx + 1}: ${w.label || `(${idx + 1})`} ${
              w.description ? `[${w.description}]` : ''
            } ---\n${w.text.trim()}`
        )
        .join('\n\n');

      const userPrompt = [
        contextNotes ? `سياق النص وملاحظات المحقق: ${contextNotes}\n` : '',
        `=== النسخة المعتمدة كأصل: ${baseLabel || 'الأصل (أ)'} ===\n${baseText.trim()}`,
        `\n${witnessBlock}`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: userPrompt,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COLLATE_SCHEMA,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'لم يعد النموذج بنتيجة للمقابلة. يرجى إعادة المحاولة.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      console.error('collate error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/manuscript/verify', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { text, focusAreas, citationStyle } = req.body as {
        text?: string;
        focusAreas?: string[];
        citationStyle?: 'traditional' | 'academic';
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: 'يرجى إدخال نص المخطوط المراد استخراج أعلامه وتوثيقه.' });
        return;
      }

      const styleInstruction =
        citationStyle === 'academic'
          ? 'صُغ الحواشي العلمية وفق أسلوب التوثيق الأكاديمي الحديث (المؤلف، عنوان الكتاب، المحقق، دار النشر/الطبعة، الجزء والصفحة إن توافر).'
          : 'صُغ الحواشي العلمية على طريقة المحققين العرب التراثيين الرصينة مع الإحالة الدقيقة للمصادر المعتمدة.';

      const focusLine =
        Array.isArray(focusAreas) && focusAreas.length > 0
          ? `ركز أولاً على الفئات الآتية: ${focusAreas.join('، ')}.`
          : 'استخرج جميع الأعلام، والأماكن والبلدان، والمصطلحات العلمية أو التاريخية أو التراثية.';

      const systemInstruction = `أنت باحث ومحقق تراثي متخصص في التراجم والجغرافيا التاريخية والمعاجم والمصطلحات التراثية.
مهمتك تنفيذ الأمر العلمي الآتي:
"استخرج كل أسماء الأعلام، الأماكن، والمصطلحات الواردة في المخطوط، ووثقها بمطابقتها مع المصادر التاريخية والجغرافية المعتمدة لكتابة الحواشي العلمية الرصينة."

استخدم البحث الموثّق للتحقق من سنوات الوفاة، والضبط الدقيق للأسماء والبلدان، والتعريف المحرر للمصطلحات، وإحالة كل عنصر إلى مصادره الكلاسيكية المعتمدة (مثل: الأعلام للزركلي، سير أعلام النبلاء للذهبي، وفيات الأعيان لابن خلكان، معجم البلدان لياقوت الحموي، لسان العرب لابن منظور، تاج العروس للزبيدي، وغيرها مما تؤيده المصادر الفعلية).
${styleInstruction}
${focusLine}

هام جداً: أخرج النتيجة حصراً بصيغة JSON صالحة داخل كود \`\`\`json ... \`\`\` مطابقة للبنية الآتية من دون نص قبلها أو بعدها:
{
  "overview": "ملخص موجز لطبيعة النص ومصادره المرجعية الرئيسية",
  "entities": [
    {
      "index": 1,
      "term": "الاسم أو المكان أو المصطلح كما ورد في النص",
      "vocalization": "الضبط الصحيح بالشكل أو النسبة",
      "category": "علم | مكان | مصطلح | كتاب",
      "datesOrRegion": "تاريخ الوفاة هجرياً وميلادياً للأعلام، أو الموقع الجغرافي للأماكن، أو المجال العلمي للمصطلحات",
      "definition": "تعريف علمي محرر وموجز وموثوق",
      "primarySources": ["المصدر الأول مع بيان موضع الإحالة", "المصدر الثاني"],
      "footnoteDraft": "صياغة الحاشية العلمية الكاملة الجاهزة للإدراج أسفل النص",
      "verificationNote": "ملاحظة تحقق أو تنبيه إن وجد خلاف في النسبة أو الضبط أو التاريخ"
    }
  ],
  "compiledFootnotes": "جميع الحواشي العلمية مرتبة ومرقمة في كتلة نصية متماسكة جاهزة للنسخ والإدراج أسفل التحقيق"
}`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: `النص المخطوط:\n${text.trim()}`,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const raw = interaction.output_text?.trim() || '';
      const sources = extractCitations(interaction as Parameters<typeof extractCitations>[0]);

      if (!raw) {
        res.status(502).json({ error: 'لم يعد النموذج بنتيجة للتوثيق. يرجى إعادة المحاولة.' });
        return;
      }

      const jsonCandidate = extractJsonBlock(raw);
      if (jsonCandidate) {
        try {
          const parsed = JSON.parse(jsonCandidate);
          res.json({
            structured: true,
            overview: typeof parsed.overview === 'string' ? parsed.overview : '',
            entities: Array.isArray(parsed.entities) ? parsed.entities : [],
            compiledFootnotes:
              typeof parsed.compiledFootnotes === 'string' ? parsed.compiledFootnotes : '',
            rawMarkdown: '',
            sources,
          });
          return;
        } catch {
          // Fall through to raw markdown display
        }
      }

      res.json({
        structured: false,
        overview: '',
        entities: [],
        compiledFootnotes: '',
        rawMarkdown: raw,
        sources,
      });
    } catch (err) {
      console.error('verify error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
