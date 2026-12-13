export type UserRole = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  ticketPrice: string;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  createdAt: string;
  cancelledAt: string | null;
  event: EventItem;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  ticketPrice: string;
  availableSeats: number;
}

export interface UpdateEventPayload {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startTime?: string;
  ticketPrice?: string;
}
