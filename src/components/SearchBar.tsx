import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { AppIcon } from './AppMedia';

interface SearchBarProps {
  initialQuery?: string;
  placeholder?: string;
  size?: 'compact' | 'hero';
  onAfterNavigate?: () => void;
}

export function SearchBar({
  initialQuery = '',
  placeholder = 'Search apps, developers, or categories (e.g. Story TV)...',
  size = 'compact',
  onAfterNavigate,
}: SearchBarProps) {
  const { apps } = useStore();
  const { navigate } = useRouter();
  const [queryText, setQueryText] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQueryText(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    return apps
      .filter(
        (app) =>
          app.name.toLowerCase().includes(q) ||
          app.shortDescription.toLowerCase().includes(q) ||
          app.category.toLowerCase().includes(q) ||
          app.developer.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [apps, queryText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    setOpen(false);
    if (!trimmed) {
      navigate('/apps');
    } else {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    }
    onAfterNavigate?.();
  };

  const handleSelectSuggestion = (slug: string) => {
    setOpen(false);
    navigate(`/apps/${slug}`);
    onAfterNavigate?.();
  };

  const inputPad = size === 'hero' ? 'py-3.5 pl-11 pr-24 text-base' : 'py-2.5 pl-10 pr-16 text-sm';

  return (
    <div ref={wrapperRef} className="relative w-full">
      <form onSubmit={handleSubmit} role="search" aria-label="Search Android apps">
        <div className="relative flex items-center">
          <Search
            className={`absolute left-3.5 text-slate-400 pointer-events-none ${
              size === 'hero' ? 'w-5 h-5' : 'w-4 h-4'
            }`}
          />
          <input
            type="search"
            value={queryText}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQueryText(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            aria-label="Search applications"
            className={`w-full bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 transition-all ${inputPad}`}
          />
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-20 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            className={`absolute right-1.5 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap ${
              size === 'hero' ? 'px-4 py-2 text-sm' : 'px-3 py-1.5 text-xs'
            }`}
          >
            Search
          </button>
        </div>
      </form>

      {open && queryText.trim().length > 0 && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
          {suggestions.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {suggestions.map((app) => (
                <li key={app.slug}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(app.slug)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <AppIcon src={app.iconUrl} alt={app.name} sizeClass="w-10 h-10" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {app.name}
                        </span>
                        <span className="text-xs text-slate-500 shrink-0">{app.category}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {app.shortDescription}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="submit"
                  onClick={handleSubmit}
                  className="w-full px-4 py-2.5 text-xs font-medium text-teal-700 bg-slate-50 hover:bg-slate-100 flex items-center justify-between cursor-pointer"
                >
                  <span>View all search results for &ldquo;{queryText.trim()}&rdquo;</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </li>
            </ul>
          ) : (
            <div className="px-4 py-4 text-sm text-slate-500">
              No matching apps found for &ldquo;{queryText.trim()}&rdquo;. Press Search to view options.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
