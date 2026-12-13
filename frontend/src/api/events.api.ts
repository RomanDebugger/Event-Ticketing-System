import type {
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload
} from '../types/api';
import { apiRequest, buildQueryString } from './client';

export function fetchUpcomingEvents(): Promise<{ events: EventItem[] }> {
  return apiRequest<{ events: EventItem[] }>('/events');
}

export function searchEvents(filters: EventSearchFilters): Promise<{ events: EventItem[] }> {
  const query = buildQueryString({
    name: filters.name,
    venue: filters.venue,
    category: filters.category,
    startDate: filters.startDate,
    endDate: filters.endDate,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice
  });
  return apiRequest<{ events: EventItem[] }>(`/events/search${query}`);
}

export function createEvent(payload: CreateEventPayload): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: payload
  });
}

export function updateEvent(
  eventId: string,
  payload: UpdateEventPayload
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'PUT',
    body: payload
  });
}

export function deleteEvent(eventId: string): Promise<void> {
  return apiRequest<void>(`/events/${eventId}`, {
    method: 'DELETE'
  });
}

export function addEventSeats(
  eventId: string,
  seats: number
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: { seats }
  });
}
