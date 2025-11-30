import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = "" }) => {
  // sanitize content: convert escaped newlines, strip emojis, fix numbered-list spacing
  const sanitize = (raw: string) => {
    if (!raw) return "";
    // convert escaped newlines to real newlines
    let s = raw.replace(/\\n/g, '\n');
  // remove surrogate-pair emojis and some common symbols (safe approach)
  s = s.replace(/([\uD800-\uDBFF][\uDC00-\uDFFF])/g, '');
  // remove miscellaneous emoji-like symbols
  s = s.replace(/[\u2600-\u26FF\u2700-\u27BF]/g, '');
    // remove stray carriage returns
    s = s.replace(/\r/g, '');
    // Fix numbered list spacing: remove extra blank lines after numbered list items
    // Replace pattern: "\n\n<number>." => "\n<number>." when it occurs inside ordered lists
    s = s.replace(/\n\s*\n(\d+\.)/g, '\n$1');
    // Trim trailing spaces
    return s.trim();
  };

  const safeContent = sanitize(content ?? '');

  return (
    <div className={`markdown-content ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Custom styling for different markdown elements
          h1: ({ children }: any) => (
            <h1 className="text-xl font-bold text-gray-900 mb-3 mt-4 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }: any) => (
            <h2 className="text-lg font-semibold text-gray-900 mb-2 mt-3 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }: any) => (
            <h3 className="text-base font-semibold text-gray-900 mb-2 mt-3 first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }: any) => (
            <h4 className="text-sm font-semibold text-gray-900 mb-1 mt-2 first:mt-0">
              {children}
            </h4>
          ),
          p: ({ children }: any) => (
            <p className="text-sm text-gray-900 mb-2 last:mb-0 leading-relaxed">
              {children}
            </p>
          ),
          ul: ({ children }: any) => (
            <ul className="list-disc list-inside text-sm text-gray-900 mb-2 space-y-1">
              {children}
            </ul>
          ),
          ol: ({ children }: any) => (
            <ol className="list-decimal list-inside text-sm text-gray-900 mb-2 space-y-1">
              {children}
            </ol>
          ),
          li: ({ children }: any) => (
            <li className="text-sm text-gray-900 leading-relaxed">
              {children}
            </li>
          ),
          blockquote: ({ children }: any) => (
            <blockquote className="border-l-4 border-gray-300 pl-4 py-2 my-2 bg-gray-50 text-sm text-gray-700 italic">
              {children}
            </blockquote>
          ),
          code: ({ children, className }: any) => {
            const isInline = !className;
            if (isInline) {
              return (
                <code className="bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded text-xs font-mono">
                  {children}
                </code>
              );
            }
            return (
              <code className="block bg-gray-100 text-gray-800 p-3 rounded text-xs font-mono overflow-x-auto my-2">
                {children}
              </code>
            );
          },
          pre: ({ children }: any) => (
            <pre className="bg-gray-100 text-gray-800 p-3 rounded text-xs font-mono overflow-x-auto my-2">
              {children}
            </pre>
          ),
          strong: ({ children }: any) => (
            <strong className="font-semibold text-gray-900">
              {children}
            </strong>
          ),
          em: ({ children }: any) => (
            <em className="italic text-gray-700">
              {children}
            </em>
          ),
          a: ({ children, href }: any) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 underline text-sm"
            >
              {children}
            </a>
          ),
          table: ({ children }: any) => (
            <div className="overflow-x-auto my-3">
              <table className="min-w-full border border-gray-300 text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }: any) => (
            <thead className="bg-gray-50">
              {children}
            </thead>
          ),
          tbody: ({ children }: any) => (
            <tbody className="bg-white">
              {children}
            </tbody>
          ),
          tr: ({ children }: any) => (
            <tr className="border-b border-gray-200">
              {children}
            </tr>
          ),
          th: ({ children }: any) => (
            <th className="px-3 py-2 text-left font-semibold text-gray-900 border-r border-gray-300 last:border-r-0">
              {children}
            </th>
          ),
          td: ({ children }: any) => (
            <td className="px-3 py-2 text-gray-700 border-r border-gray-300 last:border-r-0">
              {children}
            </td>
          ),
          hr: () => (
            <hr className="border-gray-300 my-4" />
          ),
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;
