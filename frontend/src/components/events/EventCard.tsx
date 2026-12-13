import type { EventItem } from '../../types/api';
import { formatDateTime, isEventStarted } from '../../utils/format';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const soldOut = event.availableSeats <= 0;
  const started = isEventStarted(event.startTime);
  const bookingDisabled = soldOut || started;

  let availabilityBadge: { text: string; classes: string };
  if (started) {
    availabilityBadge = {
      text: 'Event Started',
      classes: 'bg-slate-100 text-slate-600'
    };
  } else if (soldOut) {
    availabilityBadge = {
      text: 'Sold Out',
      classes: 'bg-rose-100 text-rose-700'
    };
  } else if (event.availableSeats <= 10) {
    availabilityBadge = {
      text: `Only ${event.availableSeats} left`,
      classes: 'bg-amber-100 text-amber-800'
    };
  } else {
    availabilityBadge = {
      text: `${event.availableSeats} seats available`,
      classes: 'bg-emerald-100 text-emerald-800'
    };
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-400">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Venue</dt>
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <dd>{event.venue}</dd>
          </div>

          <div className="flex items-start gap-2">
            <dt className="sr-only">Start Time</dt>
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <dd>{formatDateTime(event.startTime)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Ticket Price
            </p>
            <p className="text-xl font-bold text-slate-900">{event.ticketPrice}</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${availabilityBadge.classes}`}
          >
            {availabilityBadge.text}
          </span>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          onClick={() => onBook(event)}
          className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          {started ? 'Already Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
}
