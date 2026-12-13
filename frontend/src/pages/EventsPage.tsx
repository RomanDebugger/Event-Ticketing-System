
import { useEffect, useState } from 'react';
import { fetchUpcomingEvents, searchEvents } from '../api/events.api';
import { getErrorMessage } from '../api/client';
import { BookEventModal } from '../components/events/BookEventModal';
import { EventCard } from '../components/events/EventCard';
import { EventSearchBar } from '../components/events/EventSearchBar';
import type { BookingItem, EventItem, EventSearchFilters } from '../types/api';

export default function EventsPage() {
    const [events, setEvents] = useState<EventItem[]>([]);
    const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
    const [activeFilters, setActiveFilters] = useState<EventSearchFilters | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    async function loadEvents(filters: EventSearchFilters | null = null) {
        setIsLoading(true);
        setErrorMessage(null);

        try {
            const result = filters
                ? await searchEvents(filters)
                : await fetchUpcomingEvents();

            setEvents(result.events);
        } catch (error) {
            setErrorMessage(getErrorMessage(error, 'Unable to load events. Please try again.'));
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        void loadEvents();
    }, []);

    const handleSearch = (filters: EventSearchFilters) => {
        setActiveFilters(filters);
        setSuccessMessage(null);
        void loadEvents(filters);
    };

    const handleReset = () => {
        setActiveFilters(null);
        setSuccessMessage(null);
        void loadEvents(null);
    };

    const handleBookingCreated = (booking: BookingItem) => {
        setSelectedEvent(null);
        setSuccessMessage(
            `Booking confirmed! ${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'} reserved for ${booking.event.name}.`
        );
        void loadEvents(activeFilters);
    };

    return (
        <div className="space-y-8">
            <section>
                <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                    Discover experiences
                </p>
                <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                            Upcoming Events
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                            Find your next experience and reserve your tickets.
                        </p>
                    </div>
                    <p className="text-sm font-medium text-slate-500">
                        {events.length} event{events.length === 1 ? '' : 's'} found
                    </p>
                </div>
            </section>

            <EventSearchBar
                onSearch={handleSearch}
                onReset={handleReset}
                isLoading={isLoading}
            />

            {successMessage && (
                <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                >
                    {successMessage}
                    <button
                        type="button"
                        onClick={() => setSuccessMessage(null)}
                        className="ml-3 font-semibold underline"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {errorMessage}
                    <button
                        type="button"
                        onClick={() => void loadEvents(activeFilters)}
                        className="ml-3 font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            {isLoading ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <div
                            key={index}
                            className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
                        />
                    ))}
                </div>
            ) : events.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {events.map((event) => (
                        <EventCard
                            key={event.id}
                            event={event}
                            onBook={setSelectedEvent}
                        />
                    ))}
                </div>
            ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <h2 className="text-lg font-semibold text-slate-900">
                        No events found
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                        {activeFilters
                            ? 'Try adjusting your search filters or resetting them.'
                            : 'There are no upcoming events available right now. Check back later.'}
                    </p>
                    {activeFilters && (
                        <button
                            type="button"
                            onClick={handleReset}
                            className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                        >
                            Clear Filters
                        </button>
                    )}
                </div>
            )}

            <BookEventModal
                event={selectedEvent}
                onClose={() => setSelectedEvent(null)}
                onBookingCreated={handleBookingCreated}
            />
        </div>
    );
}
