import { useEffect, useState, type FormEvent } from 'react';
import { bookEventTickets } from '../../api/bookings.api';
import { getErrorMessage } from '../../api/client';
import type { BookingItem, EventItem } from '../../types/api';
import { calculateDecimalTotal, formatDateTime, isEventStarted } from '../../utils/format';
import { Alert } from '../ui/Alert';
import { Modal } from '../ui/Modal';

interface BookEventModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBookingCreated: (booking: BookingItem) => void;
}

export function BookEventModal({ event, onClose, onBookingCreated }: BookEventModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setTicketsInput('1');
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [event?.id]);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const isWholePositive =
    /^\d+$/.test(ticketsInput.trim()) &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1;
  const exceedsAvailability = isWholePositive && parsedTickets > event.availableSeats;
  const started = isEventStarted(event.startTime);
  const totalPreview = isWholePositive
    ? calculateDecimalTotal(event.ticketPrice, parsedTickets)
    : '0.00';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (started) {
      setErrorMessage('This event has already started and can no longer be booked.');
      return;
    }
    if (!isWholePositive) {
      setErrorMessage('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (exceedsAvailability) {
      setErrorMessage(`Only ${event.availableSeats} seats are currently available.`);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { booking } = await bookEventTickets(event.id, parsedTickets);
      onBookingCreated(booking);
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Unable to complete booking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(event)}
      title="Confirm Ticket Booking"
      subtitle={`${event.eventCode} · ${event.venue}`}
      onClose={isSubmitting ? () => {} : onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="mt-1 text-slate-600">{formatDateTime(event.startTime)}</p>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-slate-600">Price per ticket</span>
            <span className="font-semibold text-slate-900">{event.ticketPrice}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-slate-600">Available seats</span>
            <span className="font-semibold text-slate-900">{event.availableSeats}</span>
          </div>
        </div>

        <div>
          <label htmlFor="booking-tickets" className="block text-sm font-medium text-slate-700">
            Number of Tickets
          </label>
          <input
            id="booking-tickets"
            type="number"
            min={1}
            max={Math.max(1, event.availableSeats)}
            step={1}
            value={ticketsInput}
            onChange={(e) => {
              setTicketsInput(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            disabled={isSubmitting || started || event.availableSeats <= 0}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {exceedsAvailability ? (
            <p className="mt-1 text-xs font-medium text-rose-600">
              Requested quantity exceeds {event.availableSeats} available seats.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
          <span className="text-sm font-medium text-indigo-900">Calculated Total</span>
          <span className="text-xl font-bold text-indigo-700">{totalPreview}</span>
        </div>

        {errorMessage ? <Alert variant="error">{errorMessage}</Alert> : null}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={
              isSubmitting ||
              started ||
              event.availableSeats <= 0 ||
              !isWholePositive ||
              exceedsAvailability
            }
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {isSubmitting ? 'Booking...' : 'Confirm Booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
