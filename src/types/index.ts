export type UserRole = 'guest' | 'admin' | 'staff';

export type PageRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'guest-dashboard'
  | 'guest-chat'
  | 'guest-requests'
  | 'guest-bookings'
  | 'guest-recommendations'
  | 'guest-profile'
  | 'admin-login'
  | 'admin-dashboard'
  | 'admin-guests'
  | 'admin-requests'
  | 'admin-bookings'
  | 'admin-recommendations';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  guest_id: number | null;
  room_number: string | null;
}

export interface GuestProfile {
  id: number;
  user_id: number;
  room_id: number | null;
  full_name: string;
  email: string;
  phone: string;
  nationality: string;
  check_in_date: string;
  check_out_date: string;
  loyalty_tier: string;
  preferences: string;
  vip_notes?: string;
  room_number: string | null;
  room_type: string | null;
  floor: number | null;
  rate_per_night: number | null;
  amenities_json?: string;
}

export interface HotelRoom {
  id: number;
  room_number: string;
  room_type: string;
  floor: number;
  rate_per_night: number;
  status: 'Available' | 'Occupied' | 'Maintenance';
  amenities_json: string;
}

export interface ServiceCategory {
  id: number;
  slug: string;
  name: string;
  description: string;
  sla_minutes: number;
}

export interface ServiceRequestItem {
  id: number;
  guest_id: number;
  guest_name?: string;
  guest_email?: string;
  room_number: string;
  category_id: number;
  category_name: string;
  description: string;
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  status: 'Pending' | 'Accepted' | 'In Progress' | 'Completed' | 'Cancelled';
  assigned_staff: string;
  created_at: string;
  updated_at: string;
}

export interface HotelServiceItem {
  id: number;
  service_type: 'Restaurant' | 'Spa' | 'Airport Transfer' | 'Facility' | 'Additional Service';
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  capacity_per_slot: number;
  operating_hours: string;
  location: string;
  is_available: number;
  remaining_spots?: number;
}

export interface BookingItem {
  id: number;
  guest_id: number;
  guest_name?: string;
  guest_email?: string;
  room_number?: string;
  hotel_service_id: number;
  booking_type: string;
  service_name: string;
  booking_date: string;
  booking_time: string;
  party_size: number;
  special_requests: string;
  total_amount: number;
  confirmation_code: string;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
  created_at: string;
}

export interface LocalRecommendation {
  id: number;
  name: string;
  description: string;
  category:
    | 'Restaurants'
    | 'Tourist Attractions'
    | 'Shopping Malls'
    | 'Transportation'
    | 'Entertainment'
    | 'Emergency Services';
  location: string;
  distance_from_hotel: string;
  opening_hours: string;
  rating: number;
  contact_info: string;
  image_url: string;
  is_featured: number;
}

export interface ChatMessageItem {
  id: number;
  conversation_id: number;
  sender: 'guest' | 'assistant';
  content: string;
  action_type: string;
  action_payload: string;
  created_at: string;
}

export interface FeedbackItem {
  id: number;
  guest_id: number;
  guest_name?: string;
  room_number?: string;
  rating: number;
  category: string;
  comment: string;
  staff_response: string;
  status: 'Open' | 'Reviewed';
  created_at: string;
}

export interface HotelInfo {
  id: number;
  hotel_name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  check_in_time: string;
  check_out_time: string;
  breakfast_hours: string;
  wifi_network: string;
  concierge_hours: string;
}
