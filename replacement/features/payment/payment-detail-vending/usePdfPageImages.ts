// PDF をページごとの画像にするフック（PDF.js）。
// ブラウザ内蔵の PDF ビューアでは回転できないため、PDF を画像にして画像の表示に渡す。
// これにより PDF でも、回転・拡大表示・ページ送りを画像と同じ操作でできる。
import { useEffect, useState } from 'react';

// 画像にするときの倍率。拡大表示でも文字がつぶれないよう、表示より大きく描く
const RENDER_SCALE = 2;

export type PdfPagesStatus = 'none' | 'loading' | 'done' | 'failed';

export interface PdfPagesState {
  status: PdfPagesStatus;
  pageUrls: string[];
}

const EMPTY_PAGES: PdfPagesState = { status: 'none', pageUrls: [] };

// 同じ PDF を何度も描かないよう、URL ごとに結果を覚える
const renderCache = new Map<string, Promise<string[]>>();

const canvasToObjectUrl = (canvas: HTMLCanvasElement) =>
  new Promise<string>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob));
      else reject(new Error('PDF のページを画像にできませんでした'));
    }, 'image/png');
  });

const renderPdfToImages = async (src: string) => {
  // PDF.js は大きいため、PDF を表示するときだけ読み込む
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import(
    'pdfjs-dist/build/pdf.worker.min.mjs?url'
  );
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const pdf = await pdfjs.getDocument({ url: src }).promise;
  const pageUrls: string[] = [];
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const canvasContext = canvas.getContext('2d');
    if (!canvasContext) throw new Error('canvas を使えません');
    await page.render({ canvasContext, viewport }).promise;
    pageUrls.push(await canvasToObjectUrl(canvas));
  }
  await pdf.destroy();
  return pageUrls;
};

const renderWithCache = (src: string) => {
  const cached = renderCache.get(src);
  if (cached) return cached;
  const rendering = renderPdfToImages(src).catch((error: unknown) => {
    // 失敗は覚えない（次に開いたときにやり直す）
    renderCache.delete(src);
    throw error;
  });
  renderCache.set(src, rendering);
  return rendering;
};

export const usePdfPageImages = (src: string | undefined): PdfPagesState => {
  const [state, setState] = useState<PdfPagesState>(EMPTY_PAGES);

  useEffect(() => {
    if (!src) {
      setState(EMPTY_PAGES);
      return;
    }
    let isCancelled = false;
    setState({ status: 'loading', pageUrls: [] });
    renderWithCache(src)
      .then((pageUrls) => {
        if (!isCancelled) setState({ status: 'done', pageUrls });
      })
      .catch(() => {
        if (!isCancelled) setState({ status: 'failed', pageUrls: [] });
      });
    return () => {
      isCancelled = true;
    };
  }, [src]);

  return state;
};
