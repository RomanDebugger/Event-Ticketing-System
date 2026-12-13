import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client';
import { deleteEvent, fetchUpcomingEvents } from '../api/events.api';
import { AddSeatsModal } from '../components/events/AddSeatsModal';
import { AdminEventFormModal } from '../components/events/AdminEventFormModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Alert } from '../components/ui/Alert';
import type { EventItem } from '../types/api';
import { formatDateTime } from '../utils/format';

export default function AdminEventsPage() {
    const [events, setEvents] = useState<EventItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [pageError, setPageError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
    const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
    const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const loadEvents = useCallback(async () => {
        setIsLoading(true);
        setPageError(null);

        try {
            const response = await fetchUpcomingEvents();
            setEvents(response.events);
        } catch (error) {
            setPageError(getErrorMessage(error, 'Unable to load events.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadEvents();
    }, [loadEvents]);

    const openCreateModal = () => {
        setEditingEvent(null);
        setIsFormOpen(true);
        setSuccessMessage(null);
    };

    const openEditModal = (event: EventItem) => {
        setEditingEvent(event);
        setIsFormOpen(true);
        setSuccessMessage(null);
    };

    const handleEventSaved = (savedEvent: EventItem, isEdit: boolean) => {
        setIsFormOpen(false);
        setEditingEvent(null);
        setSuccessMessage(
            isEdit
                ? `${savedEvent.name} was updated successfully.`
                : `${savedEvent.name} was created successfully.`
        );
        void loadEvents();
    };

    const handleSeatsAdded = (updatedEvent: EventItem) => {
        setSeatsEvent(null);
        setSuccessMessage(`Seats were added to ${updatedEvent.name}.`);
        void loadEvents();
    };

    const handleDelete = async () => {
        if (!deletingEvent || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(null);

        try {
            await deleteEvent(deletingEvent.id);
            setSuccessMessage(`${deletingEvent.name} was deleted successfully.`);
            setDeletingEvent(null);
            await loadEvents();
        } catch (error) {
            setDeleteError(
                getErrorMessage(error, 'Unable to delete this event.')
            );
        } finally {
            setIsDeleting(false);
        }
    };

    const closeDeleteDialog = () => {
        if (isDeleting) return;
        setDeletingEvent(null);
        setDeleteError(null);
    };

    return (
        <section>
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                        Administration
                    </p>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                        Manage Events
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Create events, update event details, manage seat inventory, and remove events.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                    Create Event
                </button>
            </div>

            {successMessage ? (
                <div className="mb-5">
                    <Alert variant="success">{successMessage}</Alert>
                </div>
            ) : null}

            {pageError ? (
                <div className="mb-5">
                    <Alert variant="error">{pageError}</Alert>
                    <button
                        type="button"
                        onClick={() => void loadEvents()}
                        className="mt-3 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                        Try again
                    </button>
                </div>
            ) : null}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div>
                        <h2 className="font-semibold text-slate-900">Upcoming events</h2>
                        <p className="mt-1 text-xs text-slate-500">
                            {events.length} {events.length === 1 ? 'event' : 'events'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadEvents()}
                        disabled={isLoading}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                        {isLoading ? 'Refreshing...' : 'Refresh'}
                    </button>
                </div>

                {isLoading ? (
                    <div className="px-5 py-12 text-center text-sm text-slate-500">
                        Loading events...
                    </div>
                ) : events.length === 0 ? (
                    <div className="px-5 py-14 text-center">
                        <h3 className="font-semibold text-slate-900">No upcoming events</h3>
                        <p className="mt-2 text-sm text-slate-600">
                            Create your first event to make it available for booking.
                        </p>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                        >
                            Create Event
                        </button>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {events.map((event) => (
                            <article
                                key={event.id}
                                className="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">
                                            {event.eventCode}
                                        </span>
                                        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium capitalize text-slate-600">
                                            {event.category}
                                        </span>
                                    </div>

                                    <h3 className="mt-2 text-lg font-semibold text-slate-900">
                                        {event.name}
                                    </h3>
                                    <p className="mt-1 text-sm text-slate-600">
                                        {event.venue} · {formatDateTime(event.startTime)}
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                                        <span>
                                            Ticket price:{' '}
                                            <strong className="font-semibold text-slate-900">
                                                ₹{event.ticketPrice}
                                            </strong>
                                        </span>
                                        <span>
                                            Available seats:{' '}
                                            <strong className="font-semibold text-slate-900">
                                                {event.availableSeats}
                                            </strong>
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2 lg:shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => openEditModal(event)}
                                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSeatsEvent(event)}
                                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100"
                                    >
                                        Add Seats
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDeletingEvent(event);
                                            setDeleteError(null);
                                        }}
                                        className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>

            <AdminEventFormModal
                isOpen={isFormOpen}
                editingEvent={editingEvent}
                onClose={() => {
                    setIsFormOpen(false);
                    setEditingEvent(null);
                }}
                onSaved={handleEventSaved}
            />

            <AddSeatsModal
                event={seatsEvent}
                onClose={() => setSeatsEvent(null)}
                onSeatsAdded={handleSeatsAdded}
            />

            <ConfirmDialog
                isOpen={Boolean(deletingEvent)}
                title="Delete event?"
                description={
                    deletingEvent
                        ? `Are you sure you want to delete "${deletingEvent.name}"? This action cannot be undone. Events with booking history cannot be deleted.`
                        : ''
                }
                confirmLabel="Delete Event"
                isSubmitting={isDeleting}
                errorMessage={deleteError}
                onConfirm={() => void handleDelete()}
                onCancel={closeDeleteDialog}
            />
        </section>
    );
}