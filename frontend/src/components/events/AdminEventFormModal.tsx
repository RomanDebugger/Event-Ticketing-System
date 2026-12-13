import { useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { createEvent, updateEvent } from '../../api/events.api';
import type { EventItem } from '../../types/api';
import { isoToLocalDateTimeInput, isValidDecimalPriceInput } from '../../utils/format';
import { Alert } from '../ui/Alert';
import { Modal } from '../ui/Modal';

interface AdminEventFormModalProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSaved: (savedEvent: EventItem, isEdit: boolean) => void;
}

export function AdminEventFormModal({
  isOpen,
  editingEvent,
  onClose,
  onSaved
}: AdminEventFormModalProps) {
  const isEdit = Boolean(editingEvent);

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [startTimeLocal, setStartTimeLocal] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [availableSeats, setAvailableSeats] = useState('100');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setStartTimeLocal(isoToLocalDateTimeInput(editingEvent.startTime));
      setTicketPrice(editingEvent.ticketPrice);
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('');
      setStartTimeLocal('');
      setTicketPrice('');
      setAvailableSeats('100');
    }
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [isOpen, editingEvent]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedCode = eventCode.trim();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();
    const trimmedCategory = category.trim();
    const trimmedPrice = ticketPrice.trim();

    if (!trimmedCode || !trimmedName || !trimmedVenue || !trimmedCategory || !startTimeLocal) {
      setErrorMessage('All event fields are required.');
      return;
    }

    const parsedDate = new Date(startTimeLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setErrorMessage('Please enter a valid date and time.');
      return;
    }

    if (!isValidDecimalPriceInput(trimmedPrice)) {
      setErrorMessage('Ticket price must be a non-negative number with up to 2 decimal places.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (editingEvent) {
        // Never send availableSeats in PUT /events/:id; inventory uses /add-seats.
        const { event } = await updateEvent(editingEvent.id, {
          eventCode: trimmedCode,
          name: trimmedName,
          venue: trimmedVenue,
          category: trimmedCategory,
          startTime: parsedDate.toISOString(),
          ticketPrice: trimmedPrice
        });
        onSaved(event, true);
      } else {
        const seatsNum = Number(availableSeats);
        if (!/^\d+$/.test(availableSeats.trim()) || !Number.isInteger(seatsNum) || seatsNum < 1) {
          setErrorMessage('Initial available seats must be a positive whole integer (at least 1).');
          setIsSubmitting(false);
          return;
        }

        const { event } = await createEvent({
          eventCode: trimmedCode,
          name: trimmedName,
          venue: trimmedVenue,
          category: trimmedCategory,
          startTime: parsedDate.toISOString(),
          ticketPrice: trimmedPrice,
          availableSeats: seatsNum
        });
        onSaved(event, false);
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Unable to save event.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={isEdit ? 'Edit Event Details' : 'Create New Event'}
      subtitle={
        isEdit
          ? 'Update event metadata. To increase seat capacity, use Add Seats.'
          : 'Publish an event with initial seat availability.'
      }
      onClose={isSubmitting ? () => { } : onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-code" className="block text-sm font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="EVT-2027-01"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="event-category" className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <input
              id="event-category"
              type="text"
              required
              list="admin-category-options"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="conference"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <datalist id="admin-category-options">
              <option value="concert" />
              <option value="conference" />
              <option value="sports" />
              <option value="theatre" />
            </datalist>
          </div>
        </div>

        <div>
          <label htmlFor="event-name" className="block text-sm font-medium text-slate-700">
            Event Name
          </label>
          <input
            id="event-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Technology Summit 2027"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="event-venue" className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id="event-venue"
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Grand Convention Centre"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-start-time" className="block text-sm font-medium text-slate-700">
              Start Date &amp; Time (Local)
            </label>
            <input
              id="event-start-time"
              type="datetime-local"
              required
              value={startTimeLocal}
              onChange={(e) => setStartTimeLocal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="event-price" className="block text-sm font-medium text-slate-700">
              Ticket Price
            </label>
            <input
              id="event-price"
              type="text"
              inputMode="decimal"
              required
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              placeholder="499.00"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {!isEdit ? (
          <div>
            <label htmlFor="event-seats" className="block text-sm font-medium text-slate-700">
              Initial Available Seats
            </label>
            <input
              id="event-seats"
              type="number"
              min={1}
              step={1}
              required
              value={availableSeats}
              onChange={(e) => setAvailableSeats(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        ) : null}

        {errorMessage ? <Alert variant="error">{errorMessage}</Alert> : null}

        <div className="flex justify-end gap-3 pt-2">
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
            disabled={isSubmitting}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
