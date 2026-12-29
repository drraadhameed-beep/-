import type {
  CollationResult,
  TranscriptionResult,
  VerificationResult,
} from '../types/manuscript';

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatTranscriptionMarkdown(res: TranscriptionResult, label?: string): string {
  const c = res.codicology;
  return [
    `# التفريغ والوصف الكوديكولوجي${label ? ` — ${label}` : ''}`,
    '',
    '## أولاً: النص المفرّغ',
    res.transcription,
    '',
    res.marginaliaTranscription ? `## الحواشي والطرر والتعقيبة\n${res.marginaliaTranscription}\n` : '',
    res.rubricationNotes ? `## رصد المداد الأحمر والتنبيط\n${res.rubricationNotes}\n` : '',
    '## ثانياً: الوصف الكوديكولوجي الشامل',
    `- **نوع الخط:** ${c.scriptType}`,
    `- **سمات الرسم والإعجام:** ${c.scriptDetails}`,
    `- **المداد:** ${c.inkAnalysis}`,
    `- **الحامل المادي:** ${c.supportType}`,
    `- **حالة الورق أو الرق:** ${c.paperCondition}`,
    `- **المسطرة والأطر:** ${c.layoutAndLines}`,
    `- **التذهيب والزخارف:** ${c.illuminationAndFrames}`,
    `- **التعليقات الهامشية:** ${c.marginaliaFeatures}`,
    `- **التعقيبة والتملكات:** ${c.catchwordsAndMarks}`,
    `- **التقدير الزمني:** ${c.estimatedEra}`,
    '',
    res.uncertainReadings.length > 0
      ? [
          '## مواضع الغموض والطمس',
          ...res.uncertainReadings.map((u) => `- **${u.location}:** ${u.reading} — ${u.reason}`),
          '',
        ].join('\n')
      : '',
    res.paleographicObservations.length > 0
      ? [
          '## ملاحظات باليوغرافية',
          ...res.paleographicObservations.map((o) => `- ${o}`),
        ].join('\n')
      : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export function formatCollationMarkdown(res: CollationResult, baseLabel: string): string {
  return [
    `# تقرير المقابلة والنقد النصي — الأصل: ${baseLabel}`,
    '',
    '## الملخص النقدي العام',
    res.summary,
    '',
    '## النص المحقق المقترح',
    res.reconstructedText,
    '',
    '## جدول الفروق والقراءة الأرجح',
    '| # | الموضع | النوع | الأصل | النسخ الأخرى | القراءة الأرجح | التعليل |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...res.variants.map((v) => {
      const others = v.witnessReadings.map((w) => `${w.witnessLabel}: «${w.reading}»`).join(' / ');
      return `| ${v.index} | ${v.location} | ${v.category} | ${v.baseReading} | ${others} | **${v.recommendedReading}** | ${v.reasoning} |`;
    }),
    '',
    '## حواشي التحقيق المقترحة',
    ...res.variants.map((v) => `${v.index}. ${v.apparatusLine}`),
  ].join('\n');
}

export function formatVerificationMarkdown(res: VerificationResult): string {
  if (!res.structured) {
    const sourcesBlock =
      res.sources.length > 0
        ? `\n\n## المصادر الإلكترونية المستند إليها\n${res.sources.map((s) => `- [${s.title}](${s.url})`).join('\n')}`
        : '';
    return `# التوثيق والتحقق العلمي\n\n${res.rawMarkdown}${sourcesBlock}`;
  }
  return [
    '# التوثيق والتحقق والحواشي العلمية',
    '',
    res.overview,
    '',
    '## فهرس الأعلام والأماكن والمصطلحات',
    ...res.entities.map((e) =>
      [
        `### ${e.index}. ${e.term} (${e.category})`,
        e.vocalization ? `- **الضبط:** ${e.vocalization}` : '',
        e.datesOrRegion ? `- **التاريخ / الموقع / المجال:** ${e.datesOrRegion}` : '',
        `- **التعريف المحرر:** ${e.definition}`,
        e.primarySources.length > 0 ? `- **المصادر المعتمدة:** ${e.primarySources.join('؛ ')}` : '',
        `- **صياغة الحاشية:** ${e.footnoteDraft}`,
        e.verificationNote ? `- **ملاحظة تحقق:** ${e.verificationNote}` : '',
        '',
      ]
        .filter(Boolean)
        .join('\n')
    ),
    res.compiledFootnotes ? `## مسودة الحواشي المجمّعة\n${res.compiledFootnotes}\n` : '',
    res.sources.length > 0
      ? [
          '## المصادر الإلكترونية الموثّقة',
          ...res.sources.map((s) => `- [${s.title}](${s.url})`),
        ].join('\n')
      : '',
  ].join('\n');
}
