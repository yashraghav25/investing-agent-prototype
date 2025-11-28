import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MarkdownRenderer from './MarkdownRenderer';

interface SectorData {
  weight: number;
  qualitative: string;
  quantitative: Record<string, any>;
}

interface AnalysisData {
  session_id: string;
  trace_id: number;
  analysis: Record<string, SectorData>;
  final_response: string;
  weights: Record<string, number>;
  confidence_scores: Record<string, number>;
}

interface SectorAnalysisProps {
  analysis: AnalysisData;
  summary: string;
}

const SectorAnalysis: React.FC<SectorAnalysisProps> = ({ analysis, summary }) => {
  const [openSectors, setOpenSectors] = useState<Set<string>>(new Set());

  const toggleSector = (sectorName: string) => {
    const newOpenSectors = new Set(openSectors);
    if (newOpenSectors.has(sectorName)) {
      newOpenSectors.delete(sectorName);
    } else {
      newOpenSectors.add(sectorName);
    }
    setOpenSectors(newOpenSectors);
  };

  const formatWeight = (weight: number) => {
    return `${(weight * 100).toFixed(1)}%`;
  };

  const getWeightColor = (weight: number) => {
    if (weight >= 0.25) return 'text-green-600 bg-green-50';
    if (weight >= 0.15) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.7) return 'text-green-600';
    if (confidence >= 0.5) return 'text-yellow-600';
    return 'text-red-600';
  };

  const sectors = Object.entries(analysis.analysis);

  return (
    <div className="space-y-6">
      {/* Summary Section */}
      {summary && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6"
        >
          <div className="flex items-center gap-3 mb-3">
            <h3 className="text-lg font-semibold text-gray-900">Analysis Summary</h3>
          </div>
          <div className="prose max-w-none text-gray-800">
            <MarkdownRenderer content={String(summary)} className="text-sm" />
          </div>
        </motion.div>
      )}

      {/* Sector Analysis Dropdowns */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-5 h-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          Sector Analysis
        </h3>

        {sectors.map(([sectorName, sectorData], index) => {
          const isOpen = openSectors.has(sectorName);
          const confidence = analysis.confidence_scores[sectorName] || 0.5;

          return (
            <motion.div
              key={sectorName}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              <button
                onClick={() => toggleSector(sectorName)}
                className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${getWeightColor(sectorData.weight)}`}>
                      {formatWeight(sectorData.weight)}
                    </div>
                    <h4 className="font-semibold text-gray-900">{sectorName}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">Confidence:</span>
                    <span className={`text-sm font-medium ${getConfidenceColor(confidence)}`}>
                      {(confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <motion.div
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-gray-400"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                    />
                  </svg>
                </motion.div>
              </button>

              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 border-t border-gray-100">
                      <div className="pt-4 space-y-4">
                        {/* Qualitative Analysis */}
                        {sectorData.qualitative && (
                          <div>
                            <h5 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-4 h-4"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z"
                                />
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M6 6h.008v.008H6V6z"
                                />
                              </svg>
                              Qualitative Analysis
                            </h5>
                            <div className="bg-gray-50 p-4 rounded-lg">
                              <MarkdownRenderer content={String(sectorData.qualitative)} />
                            </div>
                          </div>
                        )}

                        {/* Quantitative Data */}
                        {sectorData.quantitative && Object.keys(sectorData.quantitative).length > 0 && (
                          <div>
                            <h5 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-4 h-4"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
                                />
                              </svg>
                              Quantitative Metrics
                            </h5>
                            <div className="bg-gray-50 p-4 rounded-lg">
                              <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                                {JSON.stringify(sectorData.quantitative, null, 2)}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Final Response */}
          {analysis.final_response && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: sectors.length * 0.1 + 0.2 }}
              className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-6"
            >
              <div className="flex items-center gap-3 mb-3">
                <h3 className="text-lg font-semibold text-gray-900">Final Recommendation</h3>
              </div>
              <div className="prose max-w-none text-gray-800">
                {/* If final_response is a JSON-like object with keys, render fields nicely */}
                {(() => {
                  const fr = analysis.final_response;
                  let parsed: any = null;
                  if (typeof fr === 'string') {
                    try {
                      parsed = JSON.parse(fr);
                    } catch (e) {
                      parsed = null;
                    }
                  } else if (typeof fr === 'object') {
                    parsed = fr;
                  }

                  // Helper to find value by checking multiple possible key names (supports Gujarati/Hindi and English)
                  const findKey = (obj: any, candidates: string[]) => {
                    if (!obj || typeof obj !== 'object') return undefined;
                    for (const c of candidates) {
                      if (Object.prototype.hasOwnProperty.call(obj, c)) return obj[c];
                    }
                    // case-insensitive match
                    const lowerMap: Record<string, any> = {};
                    for (const k of Object.keys(obj)) lowerMap[k.toLowerCase()] = obj[k];
                    for (const c of candidates) {
                      if (lowerMap[c.toLowerCase()] !== undefined) return lowerMap[c.toLowerCase()];
                    }
                    return undefined;
                  };

                  // Candidate key lists for common fields (English, Gujarati, Hindi)
                  const SUMMARY_KEYS = ['summary', 'સારાંશ', 'सारांश', 'સારાંશ'];
                  const RECOMMEND_KEYS = ['recommendations', 'ભલામણો', 'सिफारिशें', 'ભલામણ', 'સુઝાવ'];
                  const RISKS_KEYS = ['risks', 'જોખમો', 'जोखिम', 'जोखिमો'];
                  const NOTES_KEYS = ['notes', 'નોંધો', 'टिप्पणियाँ', 'નોંધ'];
                  const CONF_KEYS = ['confidence', 'વિશ્વાસ', 'विश्वास'];

                  if (parsed) {
                    const summaryVal = findKey(parsed, SUMMARY_KEYS);
                    const recsVal = findKey(parsed, RECOMMEND_KEYS);
                    const risksVal = findKey(parsed, RISKS_KEYS);
                    const notesVal = findKey(parsed, NOTES_KEYS);
                    const confVal = findKey(parsed, CONF_KEYS);

                    const hasMeaningful = (v: any) => {
                      if (v === undefined || v === null) return false;
                      if (typeof v === 'string') return v.trim().length > 0;
                      if (Array.isArray(v)) return v.length > 0;
                      if (typeof v === 'object') return Object.keys(v).length > 0;
                      return true;
                    };

                    if (hasMeaningful(summaryVal) || hasMeaningful(recsVal) || hasMeaningful(risksVal) || hasMeaningful(notesVal) || (confVal !== undefined && confVal !== null)) {
                      const parts: string[] = [];
                      if (hasMeaningful(summaryVal)) {
                        parts.push(`### Summary\n\n${String(summaryVal).trim()}`);
                      }

                      const recsArray = Array.isArray(recsVal) ? recsVal : (typeof recsVal === 'string' ? [recsVal] : []);
                      if (recsArray.length > 0) {
                        parts.push(`### Recommendations\n\n${recsArray.map((r: any) => `- ${String(r).trim()}`).join('\n')}`);
                      }

                      const risksArray = Array.isArray(risksVal) ? risksVal : (typeof risksVal === 'string' ? [risksVal] : []);
                      if (risksArray.length > 0) {
                        parts.push(`### Risks\n\n${risksArray.map((r: any) => `- ${String(r).trim()}`).join('\n')}`);
                      }

                      if (confVal !== undefined && confVal !== null && !Number.isNaN(Number(confVal))) {
                        const confNum = Number(confVal);
                        const pct = Math.round(confNum * 100);
                        parts.push(`**Confidence:** ${pct}%`);
                      }

                      if (hasMeaningful(notesVal)) {
                        parts.push(`### Notes\n\n${String(notesVal).trim()}`);
                      }

                      const md = parts.join('\n\n');
                      return <MarkdownRenderer content={md} className="text-sm" />;
                    }
                  }

                  // Fallback: render as text/markdown
                  return <MarkdownRenderer content={String(analysis.final_response)} className="text-sm" />;
                })()}
              </div>
            </motion.div>
          )}
    </div>
  );
};

export default SectorAnalysis;
