import React, { useState, useEffect } from 'react';
import { HistoryItem } from '../types';
import { getHistory, deleteHistoryItem } from '../services/storageService';
import ReactMarkdown from 'react-markdown';
import {
  Search,
  Trash2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Download,
  Filter,
} from 'lucide-react';

const HistoryView: React.FC = () => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  useEffect(() => {
    setItems(getHistory());
  }, []);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteHistoryItem(id);
    setItems(updated);
  };

  const handleCopy = (text: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExport = () => {
    if (items.length === 0) return;

    const headers = [
      'Timestamp',
      'IICRC Standard',
      'Tags',
      'Technician Field Notes',
      'IICRC Insurance Scope Narrative',
    ];
    const csvContent = [
      headers.join(','),
      ...items.map(item => {
        const date = new Date(item.timestamp).toISOString();
        const std = item.standard || item.result.standardUsed || 'S500';
        const tags = (item.tags || []).join(';');
        const input = `"${item.input.replace(/"/g, '""')}"`;
        const output = `"${item.result.text.replace(/"/g, '""')}"`;
        return `${date},${std},${tags},${input},${output}`;
      }),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `restore_renew_iicrc_claims_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const allTags = Array.from(
    new Set(items.flatMap(item => item.tags || []))
  ).sort();

  const filteredItems = items.filter(item => {
    const matchesSearch =
      item.input.toLowerCase().includes(search.toLowerCase()) ||
      item.result.text.toLowerCase().includes(search.toLowerCase()) ||
      item.tags?.some(tag => tag.toLowerCase().includes(search.toLowerCase()));

    const matchesTag = selectedTag ? item.tags?.includes(selectedTag) : true;

    return matchesSearch && matchesTag;
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Restoration Claim &amp; Audit History
          </h2>
          <p className="text-slate-600 text-sm">
            Search, review, and export past ANSI/IICRC field scope translations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search claim scopes..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
            title="Export Claim Logs to CSV"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter Controls */}
      {allTags.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-hide">
          <div className="flex items-center text-xs font-semibold text-slate-500 mr-2 shrink-0">
            <Filter className="w-3.5 h-3.5 mr-1" />
            <span>Filter by Standard / Category:</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedTag === null
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
            }`}
          >
            All Claims
          </button>
          {allTags.map(tag => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedTag === tag
                  ? 'bg-slate-900 text-amber-400'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-slate-200 text-slate-500">
            <Search className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm">No restoration claim records match your filter criteria.</p>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="mt-2 text-amber-700 text-xs font-semibold hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          filteredItems.map(item => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden transition-colors hover:border-slate-300 cursor-pointer group"
              onClick={() =>
                setExpandedId(expandedId === item.id ? null : item.id)
              }
            >
              <div className="p-4 md:p-5 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  {/* Unboxed Metadata with Typographic Separators */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                    {item.tags && item.tags.length > 0 && (
                      <>
                        <span className="font-semibold text-amber-800">
                          {item.tags.join(' · ')}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="flex items-center font-mono tabular-nums">
                      <Calendar className="w-3 h-3 mr-1" />
                      {new Date(item.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-slate-900 font-medium text-sm truncate">
                    {item.input}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={e => handleDelete(item.id, e)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                    title="Delete Claim Record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {expandedId === item.id ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </div>
              </div>

              {expandedId === item.id && (
                <div
                  className="border-t border-slate-200 bg-slate-50 p-6 cursor-auto space-y-5"
                  onClick={e => e.stopPropagation()}
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-600 mb-2">
                      Original Technician Field Notes
                    </h4>
                    <p className="text-slate-800 bg-white p-4 rounded-lg border border-slate-200 text-sm leading-relaxed">
                      {item.input}
                    </p>
                  </div>

                  <div className="relative">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-slate-900">
                        IICRC-Compliant Homeowner Insurance Narrative
                      </h4>
                      <button
                        type="button"
                        onClick={e => handleCopy(item.result.text, item.id, e)}
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1 rounded-md transition-colors"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === item.id ? 'Copied' : 'Copy Scope'}</span>
                      </button>
                    </div>
                    <div className="bg-white p-6 rounded-lg border border-slate-200 prose prose-sm max-w-none prose-p:text-slate-700 prose-headings:text-slate-900">
                      <ReactMarkdown>{item.result.text}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default HistoryView;