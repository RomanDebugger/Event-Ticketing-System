import type { BookingItem } from '../types/api';
import { apiRequest } from './client';

export function bookEventTickets(
  eventId: string,
  tickets: number
): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets }
  });
}

export function fetchMyBookings(): Promise<{ bookings: BookingItem[] }> {
  return apiRequest<{ bookings: BookingItem[] }>('/bookings/me');
}

export function cancelBooking(bookingId: string): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST'
  });
}
