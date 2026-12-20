export interface OcrLineLike {
  text: string;
  bbox?: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrParagraphLike {
  text?: string;
  lines?: OcrLineLike[];
}

export interface OcrBlockLike {
  paragraphs?: OcrParagraphLike[];
}

export interface OcrPageLike {
  text?: string;
  blocks?: OcrBlockLike[] | null;
}

/**
 * Extracts text from Tesseract structured blocks/paragraphs/lines when available,
 * preserving paragraph separation via both Tesseract's layout tree and vertical
 * line-gap geometry. Falls back cleanly to formatOcrText(page.text).
 */
export function extractStructuredOcrText(page: OcrPageLike): string {
  const blocks = page.blocks;
  if (!blocks || blocks.length === 0) {
    return formatOcrText(page.text ?? '');
  }

  const rawParagraphStrings: string[] = [];

  for (const block of blocks) {
    for (const para of block.paragraphs ?? []) {
      const lines = (para.lines ?? [])
        .map((line) => ({
          text: (line.text ?? '').replace(/[ \t]+/g, ' ').trim(),
          bbox: line.bbox,
        }))
        .filter((line) => line.text.length > 0);

      if (lines.length === 0) {
        if (para.text && para.text.trim()) {
          rawParagraphStrings.push(para.text.trim());
        }
        continue;
      }

      // Compute median line height to detect visual blank-line paragraph gaps inside a block
      const heights = lines
        .map((l) => (l.bbox ? Math.max(1, l.bbox.y1 - l.bbox.y0) : 0))
        .filter((h) => h > 0)
        .sort((a, b) => a - b);
      const medianHeight = heights.length > 0 ? (heights[Math.floor(heights.length / 2)] ?? 0) : 0;

      let currentGroup: string[] = [];
      for (let i = 0; i < lines.length; i += 1) {
        const cur = lines[i];
        if (!cur) continue;
        const prev = i > 0 ? lines[i - 1] : undefined;

        if (prev?.bbox && cur.bbox && medianHeight > 0) {
          const verticalGap = cur.bbox.y0 - prev.bbox.y1;
          if (verticalGap > medianHeight * 0.72 && currentGroup.length > 0) {
            rawParagraphStrings.push(currentGroup.join('\n'));
            currentGroup = [];
          }
        }
        currentGroup.push(cur.text);
      }

      if (currentGroup.length > 0) {
        rawParagraphStrings.push(currentGroup.join('\n'));
      }
    }
  }

  if (rawParagraphStrings.length === 0) {
    return formatOcrText(page.text ?? '');
  }

  return formatOcrText(rawParagraphStrings.join('\n\n'));
}

/**
 * Cleans raw Tesseract OCR text while preserving intentional paragraph breaks
 * and joining accidental mid-sentence line wraps so the translator receives
 * natural, full-context sentences.
 */
export function formatOcrText(rawText: string): string {
  if (!rawText) return '';

  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim();

  if (!normalized) return '';

  // Split into raw paragraph blocks separated by one or more blank lines
  const rawParagraphs = normalized.split(/\n{2,}/);
  const cleanedParagraphs: string[] = [];

  for (const block of rawParagraphs) {
    const lines = block
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) continue;

    const mergedLines: string[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const current = lines[i] ?? '';
      if (mergedLines.length === 0) {
        mergedLines.push(current);
        continue;
      }

      const prevIndex = mergedLines.length - 1;
      const prev = mergedLines[prevIndex] ?? '';

      // Preserve bullet points, numbered lists, or short standalone headings
      const isListOrBullet = /^([-*•▪◦‣]|\d+[.)]|[A-Za-z][.)])\s+/.test(current);
      const prevEndsSentence = /[.!?:;]$/.test(prev);
      const prevLooksLikeShortHeading = prev.length < 48 && !/[,;]$/.test(prev) && /^[A-Z]/.test(current);

      if (isListOrBullet || (prevEndsSentence && prevLooksLikeShortHeading)) {
        mergedLines.push(current);
      } else if (/[a-zA-Z]-$/.test(prev) && /^[a-z]/.test(current)) {
        // Rejoin hyphenated word broken across lines
        mergedLines[prevIndex] = `${prev.slice(0, -1)}${current}`;
      } else {
        mergedLines[prevIndex] = `${prev} ${current}`;
      }
    }

    const paragraph = mergedLines.join('\n').trim();
    if (paragraph) {
      cleanedParagraphs.push(paragraph);
    }
  }

  const joined = cleanedParagraphs.join('\n\n').trim();

  // Guard against pure OCR noise (e.g., lone punctuation or stray bars from borders)
  const alphanumericCount = (joined.match(/[A-Za-z0-9\u00C0-\u024F]/g) ?? []).length;
  if (alphanumericCount === 0) {
    return '';
  }

  return joined;
}

/**
 * Splits text into chunks that stay within a character budget while preserving
 * paragraph boundaries (\n\n) and sentence integrity whenever possible.
 */
export function splitTextPreservingParagraphs(text: string, maxChunkLength: number): string[] {
  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.length > 0) {
      chunks.push(current);
      current = '';
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxChunkLength) {
      flush();
      // Split oversized paragraph by sentence boundary
      const sentences = para.match(/[^.!?]+[.!?]*\s*/g) ?? [para];
      let sub = '';
      for (const sentence of sentences) {
        if ((sub + sentence).length > maxChunkLength && sub.length > 0) {
          chunks.push(sub.trim());
          sub = sentence;
        } else {
          sub += sentence;
        }
      }
      if (sub.trim().length > 0) {
        chunks.push(sub.trim());
      }
      continue;
    }

    const candidate = current.length > 0 ? `${current}\n\n${para}` : para;
    if (candidate.length > maxChunkLength) {
      flush();
      current = para;
    } else {
      current = candidate;
    }
  }

  flush();
  return chunks;
}
