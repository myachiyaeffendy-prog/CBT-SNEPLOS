import katex from 'katex';

export interface MathSegment {
  type: 'text' | 'inline' | 'block';
  content: string;
}

/**
 * Memecah string campuran teks biasa + rumus LaTeX ($...$ dan $$...$$)
 * menjadi segmen terstruktur agar dapat dirender secara aman oleh KaTeX.
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input) return [];

  const regex = /(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])+\$)/g;
  const segments: MathSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'block',
        content: token.slice(2, -2).trim(),
      });
    } else {
      segments.push({
        type: 'inline',
        content: token.slice(1, -1).trim(),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Merender satu ekspresi LaTeX menjadi HTML KaTeX dengan error handling aman.
 */
export function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'htmlAndMathml',
    });
  } catch {
    return latex;
  }
}

export interface QuickMathSymbol {
  label: string;
  preview: string;
  snippet: string;
  category: 'matematika' | 'fisika' | 'kimia';
}

export const QUICK_MATH_SYMBOLS: QuickMathSymbol[] = [
  { label: 'Pecahan', preview: 'a/b', snippet: '$\\frac{a}{b}$', category: 'matematika' },
  { label: 'Akar', preview: '√x', snippet: '$\\sqrt{x}$', category: 'matematika' },
  { label: 'Pangkat', preview: 'x²', snippet: '$x^{2}$', category: 'matematika' },
  { label: 'Indeks', preview: 'x₁', snippet: '$x_{1}$', category: 'matematika' },
  { label: 'Integral', preview: '∫ f(x) dx', snippet: '$$\\int_{a}^{b} f(x)\\,dx$$', category: 'matematika' },
  { label: 'Sigma', preview: '∑', snippet: '$\\sum_{i=1}^{n} x_i$', category: 'matematika' },
  { label: 'Limit', preview: 'lim', snippet: '$\\lim_{x \\to 0} \\frac{\\sin x}{x}$', category: 'matematika' },
  { label: 'Matriks 2×2', preview: '[a b; c d]', snippet: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$', category: 'matematika' },
  { label: 'Logaritma', preview: 'ᵃlog b', snippet: '$^{a}\\log b$', category: 'matematika' },
  { label: 'Vektor', preview: 'v⃗', snippet: '$\\vec{F} = m\\vec{a}$', category: 'fisika' },
  { label: 'Delta', preview: 'Δ', snippet: '$\\Delta x$', category: 'fisika' },
  { label: 'Omega / Ohm', preview: 'Ω', snippet: '$10\\,\\Omega$', category: 'fisika' },
  { label: 'Derajat', preview: '°', snippet: '$45^{\\circ}$', category: 'fisika' },
  { label: 'Panah Reaksi', preview: '→', snippet: '$2\\text{H}_2 + \\text{O}_2 \\xrightarrow{\\Delta} 2\\text{H}_2\\text{O}$', category: 'kimia' },
  { label: 'Kesetimbangan', preview: '⇌', snippet: '$\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3$', category: 'kimia' },
  { label: 'Ion / Muatan', preview: 'SO₄²⁻', snippet: '$\\text{SO}_4^{2-}$', category: 'kimia' },
];
