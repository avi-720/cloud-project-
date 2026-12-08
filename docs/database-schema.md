# Database Schema Overview

## Tables & Relationships

1. **users**: Core authentication identities (`id`, `email`, `password_hash`, `full_name`, `role`, `staff_department`, `is_active`).
2. **hotel_rooms**: Suite inventory (`id`, `room_number`, `room_type`, `floor`, `rate_per_night`, `status`, `amenities_json`).
3. **guests**: Stay profiles linked 1:1 to `users` and N:1 to `hotel_rooms` (`check_in_date`, `check_out_date`, `loyalty_tier`, `preferences`).
4. **service_categories**: Predefined request types (`Room Cleaning`, `Extra Towels`, `Room Service`, `Laundry`, `Maintenance Assistance`, `Transportation`, `Wake-up Calls`) with SLA targets.
5. **service_requests**: Guest tickets linked to `guests` and `service_categories` (`priority`, `status`, `assigned_staff`).
6. **hotel_services**: Bookable property amenities (`Restaurant`, `Spa`, `Airport Transfer`, `Facility`, `Additional Service`) with `capacity_per_slot`.
7. **bookings**: Verified guest reservations linked to `guests` and `hotel_services` (`booking_date`, `booking_time`, `party_size`, `confirmation_code`, `status`).
8. **local_recommendations**: Nearby attractions, dining, shopping, transit, entertainment, and emergency services.
9. **chatbot_conversations**: Guest conversation threads.
10. **chatbot_messages**: Individual messages (`guest` / `assistant`) plus structured `action_type` and `action_payload`.
11. **feedback**: Guest stay ratings (1–5), comments, and staff responses.
