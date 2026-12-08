import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'concierge.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
`);

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('guest', 'admin', 'staff')) DEFAULT 'guest',
      staff_department TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS hotel_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_number TEXT NOT NULL UNIQUE,
      room_type TEXT NOT NULL,
      floor INTEGER NOT NULL,
      rate_per_night REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Available', 'Occupied', 'Maintenance')) DEFAULT 'Available',
      amenities_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      room_id INTEGER,
      phone TEXT NOT NULL DEFAULT '',
      nationality TEXT NOT NULL DEFAULT '',
      check_in_date TEXT NOT NULL,
      check_out_date TEXT NOT NULL,
      loyalty_tier TEXT NOT NULL DEFAULT 'Signature',
      preferences TEXT NOT NULL DEFAULT '',
      vip_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (room_id) REFERENCES hotel_rooms(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_guests_user_id ON guests(user_id);

    CREATE TABLE IF NOT EXISTS service_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      sla_minutes INTEGER NOT NULL DEFAULT 20,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_id INTEGER NOT NULL,
      room_number TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      category_name TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Low', 'Normal', 'High', 'Urgent')) DEFAULT 'Normal',
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled')) DEFAULT 'Pending',
      assigned_staff TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES service_categories(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_requests_guest_id ON service_requests(guest_id);
    CREATE INDEX IF NOT EXISTS idx_requests_status ON service_requests(status);

    CREATE TABLE IF NOT EXISTS hotel_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_type TEXT NOT NULL CHECK(service_type IN ('Restaurant', 'Spa', 'Airport Transfer', 'Facility', 'Additional Service')),
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      capacity_per_slot INTEGER NOT NULL DEFAULT 10,
      operating_hours TEXT NOT NULL DEFAULT '07:00 - 22:00',
      location TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_id INTEGER NOT NULL,
      hotel_service_id INTEGER NOT NULL,
      booking_type TEXT NOT NULL,
      service_name TEXT NOT NULL,
      booking_date TEXT NOT NULL,
      booking_time TEXT NOT NULL,
      party_size INTEGER NOT NULL DEFAULT 1,
      special_requests TEXT NOT NULL DEFAULT '',
      total_amount REAL NOT NULL DEFAULT 0,
      confirmation_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')) DEFAULT 'Confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE CASCADE,
      FOREIGN KEY (hotel_service_id) REFERENCES hotel_services(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_guest_id ON bookings(guest_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_date_time ON bookings(hotel_service_id, booking_date, booking_time);

    CREATE TABLE IF NOT EXISTS local_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Restaurants', 'Tourist Attractions', 'Shopping Malls', 'Transportation', 'Entertainment', 'Emergency Services')),
      location TEXT NOT NULL,
      distance_from_hotel TEXT NOT NULL,
      opening_hours TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.5,
      contact_info TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_recommendations_category ON local_recommendations(category);

    CREATE TABLE IF NOT EXISTS chatbot_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_id INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT 'Concierge Conversation',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chatbot_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender TEXT NOT NULL CHECK(sender IN ('guest', 'assistant')),
      content TEXT NOT NULL,
      action_type TEXT NOT NULL DEFAULT '',
      action_payload TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES chatbot_conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chatbot_messages(conversation_id);

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      category TEXT NOT NULL DEFAULT 'Overall Stay',
      comment TEXT NOT NULL,
      staff_response TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('Open', 'Reviewed')) DEFAULT 'Open',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS hotel_info (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      hotel_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      check_in_time TEXT NOT NULL,
      check_out_time TEXT NOT NULL,
      breakfast_hours TEXT NOT NULL,
      wifi_network TEXT NOT NULL,
      concierge_hours TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const roomCount = (db.prepare('SELECT COUNT(*) as count FROM hotel_rooms').get() as { count: number }).count;
  if (roomCount === 0) {
    const insertRoom = db.prepare(`
      INSERT INTO hotel_rooms (room_number, room_type, floor, rate_per_night, status, amenities_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const rooms: Array<[string, string, number, number, string, string]> = [
      ['302', 'Deluxe King', 3, 390, 'Available', JSON.stringify(['Harbor Balcony', 'Rain Shower', 'Nespresso Bar', 'High-Speed Wi-Fi'])],
      ['408', 'Harbor View Suite', 4, 580, 'Available', JSON.stringify(['Panoramic Bay Glass', 'Separate Living Salon', 'Soaking Tub', '24h Butler Pantry'])],
      ['512', 'Executive Corner King', 5, 490, 'Available', JSON.stringify(['Executive Lounge Access', 'Work Alcove', 'Bose Sound', 'Pillow Menu'])],
      ['604', 'Aurelia Terrace Suite', 6, 720, 'Available', JSON.stringify(['Private Wrap Terrace', 'Dining Table for 4', 'Thermal Spa Access', 'Chauffeur Credit'])],
      ['710', 'Premier Twin Studio', 7, 420, 'Available', JSON.stringify(['Two Queen Beds', 'City Skyline View', 'Smart Climate', 'Walk-in Closet'])],
      ['801', 'Grand Penthouse', 8, 1250, 'Available', JSON.stringify(['Private Elevator Key', 'Grand Piano Lounge', '2-Bedroom Residence', 'Dedicated Concierge'])],
    ];
    for (const r of rooms) {
      insertRoom.run(...r);
    }
  }

  const catCount = (db.prepare('SELECT COUNT(*) as count FROM service_categories').get() as { count: number }).count;
  if (catCount === 0) {
    const insertCat = db.prepare(`
      INSERT INTO service_categories (slug, name, description, sla_minutes)
      VALUES (?, ?, ?, ?)
    `);
    const cats: Array<[string, string, string, number]> = [
      ['room-cleaning', 'Room Cleaning', 'Full housekeeping refresh, turndown service, and linen replacement.', 25],
      ['extra-towels', 'Extra Towels', 'Fresh Egyptian cotton bath towels, robes, and bathroom amenities.', 10],
      ['room-service', 'Room Service', 'In-room dining delivery, morning coffee tray, or midnight menu.', 30],
      ['laundry', 'Laundry', 'Same-day pressing, dry cleaning, and garment valet pickup.', 20],
      ['maintenance', 'Maintenance Assistance', 'Engineering support for climate, lighting, safe, or AV systems.', 15],
      ['transportation', 'Transportation', 'Valet car retrieval, private sedan dispatch, or airport shuttle.', 15],
      ['wake-up-call', 'Wake-up Calls', 'Personalized morning wake-up call with optional espresso delivery.', 5],
    ];
    for (const c of cats) {
      insertCat.run(...c);
    }
  }

  const svcCount = (db.prepare('SELECT COUNT(*) as count FROM hotel_services').get() as { count: number }).count;
  if (svcCount === 0) {
    const insertSvc = db.prepare(`
      INSERT INTO hotel_services (service_type, name, description, price, duration_minutes, capacity_per_slot, operating_hours, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const services: Array<[string, string, string, number, number, number, string, string]> = [
      ['Restaurant', 'Lumen Waterfront Bistro', 'Coastal fine dining featuring wood-fired seafood, seasonal tasting menus, and harbor views.', 95, 90, 24, '17:30 - 23:00', 'Lobby Terrace, Level 1'],
      ['Restaurant', 'The Conservatory Breakfast Salon', 'Artisanal morning buffet, made-to-order eggs, single-origin espresso, and fresh patisserie.', 42, 60, 40, '06:30 - 10:30', 'Mezzanine Atrium, Level 2'],
      ['Restaurant', 'Vespera Rooftop Lounge', 'Craft botanical cocktails, small plates, and acoustic jazz overlooking the harbor skyline.', 55, 90, 18, '16:00 - 01:00', 'Skyline Deck, Level 9'],
      ['Spa', 'Thermal Stone & Hydrotherapy Circuit', '90-minute guided mineral pool, cedar sauna, steam sanctuary, and quiet tea lounge.', 140, 90, 8, '08:00 - 21:00', 'Aurelia Sanctuary, Level B1'],
      ['Spa', 'Signature Deep Renewal Massage', '60-minute bespoke therapeutic massage with warm basalt stones and organic botanical oils.', 210, 60, 4, '09:00 - 20:30', 'Aurelia Sanctuary, Level B1'],
      ['Airport Transfer', 'Private Executive Sedan (Airport Pickup/Drop-off)', 'Dedicated Mercedes E-Class chauffeur with flight tracking, luggage assistance, and bottled water.', 115, 45, 3, '24 Hours', 'Main Porte-Cochere'],
      ['Airport Transfer', 'Luxury SUV Group Transfer', 'Spacious executive SUV for up to 5 passengers with luggage to International Terminal.', 165, 45, 2, '24 Hours', 'Main Porte-Cochere'],
      ['Facility', 'Harbor Poolside Private Cabana', 'Half-day reserved sunbed pavilion with chilled fruit platter, towels, and dedicated server.', 180, 240, 6, '08:00 - 19:00', 'Harbor Deck, Level 3'],
      ['Facility', 'Executive Harbor Boardroom', 'Private glass meeting suite for up to 12 guests with 4K conferencing and espresso service.', 150, 120, 2, '07:00 - 21:00', 'Business Mezzanine, Level 2'],
      ['Additional Service', 'Late Checkout Extension (Until 15:00)', 'Extend suite access through mid-afternoon subject to daily suite occupancy availability.', 85, 240, 6, '11:00 - 15:00', 'Guest Relations Desk'],
    ];
    for (const s of services) {
      insertSvc.run(...s);
    }
  }

  const recCount = (db.prepare('SELECT COUNT(*) as count FROM local_recommendations').get() as { count: number }).count;
  if (recCount === 0) {
    const insertRec = db.prepare(`
      INSERT INTO local_recommendations (name, description, category, location, distance_from_hotel, opening_hours, rating, contact_info, image_url, is_featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const recs: Array<[string, string, string, string, string, string, number, string, string, number]> = [
      [
        'Osteria Maris',
        'Handmade coastal pasta, dry-aged Adriatic fish, and an acclaimed Italian cellar two blocks from the pier.',
        'Restaurants',
        '142 Harbor Promenade',
        '0.3 km · 4 min walk',
        '12:00 - 23:00',
        4.9,
        '+1 (555) 234-8810',
        '/src/assets/images/dining_lumen_bistro_1796655152814.jpg',
        1,
      ],
      [
        'Kuroya Robata & Sake',
        'Intimate binchotan charcoal grill counter serving seasonal omakase skewers and rare Kyoto sake.',
        'Restaurants',
        '88 Old Customs Alley',
        '0.6 km · 8 min walk',
        '17:30 - 23:30',
        4.8,
        '+1 (555) 234-9120',
        '/src/assets/images/dining_lumen_bistro_1796655152814.jpg',
        0,
      ],
      [
        'National Maritime & Modern Art Museum',
        'Waterfront architectural landmark showcasing contemporary sculpture, maritime heritage, and twilight roof walks.',
        'Tourist Attractions',
        '1 Pier Cultural Plaza',
        '0.5 km · 6 min walk',
        '09:30 - 18:30',
        4.8,
        '+1 (555) 234-4400',
        '/src/assets/images/local_waterfront_promenade_1796655153131.jpg',
        1,
      ],
      [
        'Botanic Conservatory & Skybridge',
        'Historic glasshouse gardens connected to an elevated coastal walkway with panoramic bay sunset viewpoints.',
        'Tourist Attractions',
        '400 Bayside Park',
        '1.4 km · 6 min drive',
        '07:00 - 20:00',
        4.7,
        '+1 (555) 234-5520',
        '/src/assets/images/local_waterfront_promenade_1796655153131.jpg',
        0,
      ],
      [
        'The Sovereign Galleria',
        'Luxury waterfront shopping destination featuring flagship fashion houses, bespoke tailors, and artisan chocolatiers.',
        'Shopping Malls',
        '210 Meridian Boulevard',
        '0.8 km · 10 min walk',
        '10:00 - 21:30',
        4.7,
        '+1 (555) 234-7700',
        '',
        1,
      ],
      [
        'Harbor Artisan Market Hall',
        'Curated indoor food and design market with local ceramics, specialty coffee roasters, and regional gourmet gifts.',
        'Shopping Malls',
        '55 Dockside Way',
        '0.4 km · 5 min walk',
        '08:00 - 20:00',
        4.6,
        '+1 (555) 234-6190',
        '',
        0,
      ],
      [
        'Central Harbor Express Rail Station',
        'Direct 22-minute high-speed airport rail link and regional metro hub with contactless tap-to-ride gates.',
        'Transportation',
        '10 Station Square',
        '0.7 km · 9 min walk',
        '04:30 - 00:30',
        4.6,
        '+1 (555) 234-1100',
        '',
        0,
      ],
      [
        'Waterfront Ferry Terminal (Pier 3)',
        'Scenic electric harbour ferries connecting the financial district, island vineyards, and coastal neighborhoods.',
        'Transportation',
        'Pier 3 Embarcadero',
        '0.2 km · 3 min walk',
        '06:00 - 22:30',
        4.8,
        '+1 (555) 234-1250',
        '',
        0,
      ],
      [
        'Grand Symphony & Lyric Opera House',
        'Acclaimed waterfront concert hall hosting evening philharmonic performances, chamber recitals, and ballet.',
        'Entertainment',
        '18 Symphony Walk',
        '0.9 km · 11 min walk',
        '18:00 - 23:00',
        4.9,
        '+1 (555) 234-3030',
        '/src/assets/images/local_waterfront_promenade_1796655153131.jpg',
        1,
      ],
      [
        'Blue Note Waterfront Jazz Club',
        'Velvet-draped subterranean jazz listening room with nightly quartets and vintage vinyl sessions.',
        'Entertainment',
        '74 Beacon Street',
        '1.1 km · 4 min drive',
        '19:00 - 02:00',
        4.7,
        '+1 (555) 234-3199',
        '',
        0,
      ],
      [
        'St. Jude Bayview Medical Center (24h ER)',
        'Full-service international hospital with 24-hour emergency department, multilingual staff, and urgent care.',
        'Emergency Services',
        '620 Civic Health Way',
        '1.9 km · 7 min drive',
        'Open 24 Hours',
        4.8,
        'Emergency: 911 · Desk: +1 (555) 234-0911',
        '',
        0,
      ],
      [
        'Harbor 24/7 Pharmacy & Travel Clinic',
        'Late-night prescription dispensary, travel essentials, and concierge prescription delivery to the hotel.',
        'Emergency Services',
        '115 Meridian Boulevard',
        '0.6 km · 7 min walk',
        'Open 24 Hours',
        4.6,
        '+1 (555) 234-0820',
        '',
        0,
      ],
    ];
    for (const r of recs) {
      insertRec.run(...r);
    }
  }

  const infoCount = (db.prepare('SELECT COUNT(*) as count FROM hotel_info').get() as { count: number }).count;
  if (infoCount === 0) {
    db.prepare(`
      INSERT INTO hotel_info (id, hotel_name, tagline, address, phone, email, check_in_time, check_out_time, breakfast_hours, wifi_network, concierge_hours)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'The Aurelia Grand',
      'Waterfront Hospitality & Intelligent Concierge',
      '100 Harbor Promenade, Bayfront District',
      '+1 (555) 890-4000',
      'concierge@aureliagrand.com',
      '15:00',
      '11:00',
      '06:30 - 10:30 Daily (Conservatory Salon, Level 2)',
      'Aurelia_Guest_5G',
      '24 Hours Daily'
    );
  }
}
