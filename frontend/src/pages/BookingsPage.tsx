
import { useCallback, useEffect, useState } from 'react';
import { cancelBooking, fetchMyBookings } from '../api/bookings.api';
import { getErrorMessage } from '../api/client';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { BookingItem } from '../types/api';
import { formatDateTime, isEventStarted } from '../utils/format';

export default function BookingsPage() {
    const [bookings, setBookings] = useState<BookingItem[]>([]);
    const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isCancelling, setIsCancelling] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [cancelError, setCancelError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const loadBookings = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);

        try {
            const result = await fetchMyBookings();
            setBookings(result.bookings);
        } catch (error) {
            setErrorMessage(getErrorMessage(error, 'Unable to load your bookings.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadBookings();
    }, [loadBookings]);

    const handleCancel = async () => {
        if (!selectedBooking || isCancelling) return;

        setIsCancelling(true);
        setCancelError(null);

        try {
            await cancelBooking(selectedBooking.id);
            setSelectedBooking(null);
            setSuccessMessage('Your booking has been cancelled successfully.');
            await loadBookings();
        } catch (error) {
            setCancelError(getErrorMessage(error, 'Unable to cancel this booking.'));
        } finally {
            setIsCancelling(false);
        }
    };

    return (
        <div className="space-y-8">
            <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                        Your reservations
                    </p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                        My Bookings
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        View your ticket reservations and manage upcoming events.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadBookings()}
                    disabled={isLoading}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    {isLoading ? 'Refreshing...' : 'Refresh'}
                </button>
            </section>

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
                        onClick={() => void loadBookings()}
                        className="ml-3 font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            {!isLoading && !errorMessage && bookings.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <h2 className="text-lg font-semibold text-slate-900">
                        No bookings yet
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Your ticket reservations will appear here once you book an event.
                    </p>
                    <a
                        href="/events"
                        className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                        Explore Events
                    </a>
                </div>
            )}

            {isLoading && (
                <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, index) => (
                        <div
                            key={index}
                            className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white"
                        />
                    ))}
                </div>
            )}

            {!isLoading && bookings.length > 0 && (
                <div className="space-y-4">
                    {bookings.map((booking) => {
                        const eventStarted = isEventStarted(booking.event.startTime);
                        const canCancel =
                            booking.status === 'CONFIRMED' && !eventStarted;

                        return (
                            <article
                                key={booking.id}
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                            >
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                                                {booking.event.category}
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${booking.status === 'CONFIRMED'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-slate-100 text-slate-600'
                                                    }`}
                                            >
                                                {booking.status}
                                            </span>
                                        </div>

                                        <h2 className="mt-3 text-xl font-bold text-slate-900">
                                            {booking.event.name}
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            {booking.event.venue}
                                        </p>
                                        <p className="mt-2 text-sm text-slate-600">
                                            {formatDateTime(booking.event.startTime)}
                                        </p>
                                    </div>

                                    <div className="shrink-0 sm:text-right">
                                        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                            Booking total
                                        </p>
                                        <p className="mt-1 text-2xl font-bold text-slate-900">
                                            {booking.totalPrice}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                                            {' '}× {booking.unitPriceAtBooking}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                                    <div className="text-xs text-slate-500">
                                        <p>Booking ID: {booking.id}</p>
                                        <p className="mt-1">
                                            Booked on {formatDateTime(booking.createdAt)}
                                        </p>
                                        {booking.cancelledAt && (
                                            <p className="mt-1">
                                                Cancelled on {formatDateTime(booking.cancelledAt)}
                                            </p>
                                        )}
                                    </div>

                                    {canCancel ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedBooking(booking);
                                                setCancelError(null);
                                            }}
                                            className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                                        >
                                            Cancel Booking
                                        </button>
                                    ) : booking.status === 'CONFIRMED' ? (
                                        <span className="text-xs font-medium text-slate-500">
                                            Event has started — cancellation unavailable
                                        </span>
                                    ) : (
                                        <span className="text-xs font-medium text-slate-500">
                                            This booking has been cancelled
                                        </span>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                isOpen={Boolean(selectedBooking)}
                title="Cancel this booking?"
                description={
                    selectedBooking
                        ? `You are about to cancel ${selectedBooking.tickets} ticket(s) for "${selectedBooking.event.name}". This action cannot be undone.`
                        : ''
                }
                confirmLabel="Confirm Cancellation"
                isSubmitting={isCancelling}
                errorMessage={cancelError}
                variant="danger"
                onConfirm={() => void handleCancel()}
                onCancel={() => {
                    if (!isCancelling) {
                        setSelectedBooking(null);
                        setCancelError(null);
                    }
                }}
            />
        </div>
    );
}
