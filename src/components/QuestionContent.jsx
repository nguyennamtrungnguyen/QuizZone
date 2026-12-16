/**
 * Renders question text with support for fenced code blocks (```java ... ```)
 * and inline backtick code (`...`).
 */
export function renderInlineCode(text) {
  if (!text || typeof text !== 'string') return text;
  const parts = text.split(/(`[^`]+`)/g);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-sky-100/80 text-sky-900 font-mono text-[0.9em] font-semibold border border-sky-200/70"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export default function QuestionContent({ text, className = '' }) {
  if (!text || typeof text !== 'string') return null;

  // Split by fenced code blocks ```lang\n...\n```
  const segments = text.split(/(```[\s\S]*?```)/g);

  if (segments.length === 1) {
    return (
      <div className={`whitespace-pre-line ${className}`}>
        {renderInlineCode(text)}
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {segments.map((seg, idx) => {
        if (!seg.trim()) return null;

        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          let lang = 'java';
          let code = inner;

          if (firstNewline !== -1) {
            const maybeLang = inner.slice(0, firstNewline).trim();
            if (/^[a-zA-Z0-9_+-]*$/.test(maybeLang)) {
              lang = maybeLang || 'java';
              code = inner.slice(firstNewline + 1);
            }
          }

          return (
            <div
              key={idx}
              className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-md text-left font-normal"
            >
              <div className="px-3.5 py-1.5 bg-slate-800/90 border-b border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-300">
                  {lang}
                </span>
              </div>
              <pre className="p-3.5 sm:p-4 overflow-x-auto text-xs sm:text-sm font-mono text-slate-100 leading-relaxed">
                <code>{code.replace(/\n$/, '')}</code>
              </pre>
            </div>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-line">
            {renderInlineCode(seg.trim())}
          </p>
        );
      })}
    </div>
  );
}
