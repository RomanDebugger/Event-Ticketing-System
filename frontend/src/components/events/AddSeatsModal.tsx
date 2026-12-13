import { useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { addEventSeats } from '../../api/events.api';
import type { EventItem } from '../../types/api';
import { Alert } from '../ui/Alert';
import { Modal } from '../ui/Modal';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSeatsAdded: (updatedEvent: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onSeatsAdded }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setSeatsInput('25');
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [event?.id]);

  if (!event) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsed = Number(seatsInput);
    if (!/^\d+$/.test(seatsInput.trim()) || !Number.isInteger(parsed) || parsed < 1) {
      setErrorMessage('Seats to add must be a positive whole integer (at least 1).');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { event: updated } = await addEventSeats(event.id, parsed);
      onSeatsAdded(updated);
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Unable to add seats.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(event)}
      title="Add Seats to Event"
      subtitle={`${event.eventCode} · ${event.name}`}
      onClose={isSubmitting ? () => {} : onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          This atomically increases available seat inventory for this event. Current available
          seats: <span className="font-semibold text-slate-900">{event.availableSeats}</span>.
        </p>

        <div>
          <label htmlFor="add-seats-count" className="block text-sm font-medium text-slate-700">
            Additional Seats
          </label>
          <input
            id="add-seats-count"
            type="number"
            min={1}
            step={1}
            required
            value={seatsInput}
            onChange={(e) => {
              setSeatsInput(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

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
            {isSubmitting ? 'Updating...' : 'Add Seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
