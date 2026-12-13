import { useState, type FormEvent } from 'react';
import type { EventSearchFilters } from '../../types/api';
import { isValidDecimalPriceInput } from '../../utils/format';

interface EventSearchBarProps {
  onSearch: (filters: EventSearchFilters) => void;
  onReset: () => void;
  isLoading: boolean;
}

const EMPTY_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: ''
};

export function EventSearchBar({ onSearch, onReset, isLoading }: EventSearchBarProps) {
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateField = (field: keyof EventSearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    if (validationError) {
      setValidationError(null);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const start = filters.startDate?.trim();
    const end = filters.endDate?.trim();
    if (start && end && start > end) {
      setValidationError('Start date cannot be after end date.');
      return;
    }

    const minP = filters.minPrice?.trim();
    const maxP = filters.maxPrice?.trim();
    if (minP && !isValidDecimalPriceInput(minP)) {
      setValidationError('Minimum price must be a non-negative number (up to 2 decimal places).');
      return;
    }
    if (maxP && !isValidDecimalPriceInput(maxP)) {
      setValidationError('Maximum price must be a non-negative number (up to 2 decimal places).');
      return;
    }
    if (minP && maxP && Number(minP) > Number(maxP)) {
      setValidationError('Minimum price cannot exceed maximum price.');
      return;
    }

    setValidationError(null);
    onSearch(filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setValidationError(null);
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="search-name" className="block text-xs font-semibold text-slate-600">
            Event Name
          </label>
          <input
            id="search-name"
            type="text"
            value={filters.name ?? ''}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g. Summit, Jazz"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="search-venue" className="block text-xs font-semibold text-slate-600">
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="e.g. Convention Centre"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="search-category" className="block text-xs font-semibold text-slate-600">
            Category
          </label>
          <input
            id="search-category"
            type="text"
            list="category-suggestions"
            value={filters.category ?? ''}
            onChange={(e) => updateField('category', e.target.value)}
            placeholder="concert, conference, sports..."
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <datalist id="category-suggestions">
            <option value="concert" />
            <option value="conference" />
            <option value="sports" />
            <option value="theatre" />
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="search-min-price" className="block text-xs font-semibold text-slate-600">
              Min Price
            </label>
            <input
              id="search-min-price"
              type="text"
              inputMode="decimal"
              value={filters.minPrice ?? ''}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0.00"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="search-max-price" className="block text-xs font-semibold text-slate-600">
              Max Price
            </label>
            <input
              id="search-max-price"
              type="text"
              inputMode="decimal"
              value={filters.maxPrice ?? ''}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="500.00"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="search-start-date" className="block text-xs font-semibold text-slate-600">
            From Date (UTC)
          </label>
          <input
            id="search-start-date"
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => updateField('startDate', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="search-end-date" className="block text-xs font-semibold text-slate-600">
            To Date (UTC)
          </label>
          <input
            id="search-end-date"
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => updateField('endDate', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {isLoading ? 'Searching...' : 'Search Events'}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleReset}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Reset
          </button>
        </div>
      </div>

      {validationError ? (
        <p className="mt-3 text-sm font-medium text-rose-600">{validationError}</p>
      ) : null}
    </form>
  );
}
