import crypto from 'node:crypto';
import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  Type,
} from '@google/genai';
import { db } from './db.ts';

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface GuestContext {
  guestId: number;
  fullName: string;
  roomNumber: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  loyaltyTier: string;
}

export interface ConciergeReply {
  reply: string;
  actionType: string;
  actionPayload: Record<string, unknown> | null;
  engine: 'gemini-4-hydrogen' | 'rule-based-fallback';
}

const createServiceRequestDecl: FunctionDeclaration = {
  name: 'create_service_request',
  description:
    'Create a verified hotel service request for the guest (e.g. Room Cleaning, Extra Towels, Room Service, Laundry, Maintenance Assistance, Transportation, Wake-up Calls).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category_name: {
        type: Type.STRING,
        description:
          'Must match one of: Room Cleaning, Extra Towels, Room Service, Laundry, Maintenance Assistance, Transportation, Wake-up Calls',
      },
      description: {
        type: Type.STRING,
        description: 'Clear description of what the guest requested, including any specific quantities or timing.',
      },
      priority: {
        type: Type.STRING,
        description: 'Priority level: Low, Normal, High, or Urgent',
      },
    },
    required: ['category_name', 'description'],
  },
};

const checkAvailabilityDecl: FunctionDeclaration = {
  name: 'check_service_availability',
  description:
    'Check real-time availability for a hotel restaurant, spa treatment, airport transfer, facility, or late checkout before confirming a booking.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      service_query: {
        type: Type.STRING,
        description: 'Name or type of service (e.g. Lumen Waterfront Bistro, Spa, Airport Transfer, Late Checkout).',
      },
      booking_date: {
        type: Type.STRING,
        description: 'Date in YYYY-MM-DD format.',
      },
      booking_time: {
        type: Type.STRING,
        description: 'Time in HH:MM 24-hour format (e.g. 19:30).',
      },
      party_size: {
        type: Type.INTEGER,
        description: 'Number of guests or spots needed.',
      },
    },
    required: ['service_query', 'booking_date', 'booking_time'],
  },
};

const createBookingDecl: FunctionDeclaration = {
  name: 'create_booking',
  description:
    'Create and confirm a hotel booking ONLY after verifying availability and obtaining date, time, and party size from the guest.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      hotel_service_id: {
        type: Type.INTEGER,
        description: 'ID of the hotel service returned by check_service_availability.',
      },
      booking_date: {
        type: Type.STRING,
        description: 'Date in YYYY-MM-DD format.',
      },
      booking_time: {
        type: Type.STRING,
        description: 'Time in HH:MM 24-hour format.',
      },
      party_size: {
        type: Type.INTEGER,
        description: 'Number of guests.',
      },
      special_requests: {
        type: Type.STRING,
        description: 'Dietary notes, flight number, or special preferences.',
      },
    },
    required: ['hotel_service_id', 'booking_date', 'booking_time', 'party_size'],
  },
};

const searchRecommendationsDecl: FunctionDeclaration = {
  name: 'search_local_recommendations',
  description:
    'Look up curated local restaurants, tourist attractions, shopping malls, transportation hubs, entertainment venues, or emergency services near the hotel.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category: {
        type: Type.STRING,
        description:
          'Optional category filter: Restaurants, Tourist Attractions, Shopping Malls, Transportation, Entertainment, Emergency Services',
      },
      keyword: {
        type: Type.STRING,
        description: 'Optional search keyword.',
      },
    },
  },
};

const getHotelInfoDecl: FunctionDeclaration = {
  name: 'get_hotel_information',
  description:
    'Retrieve official hotel hours, breakfast times, check-in/check-out policies, Wi-Fi details, and available hotel services.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      include_services: {
        type: Type.BOOLEAN,
        description: 'Whether to include the list of bookable hotel services.',
      },
    },
  },
};

function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  guest: GuestContext
): { result: Record<string, unknown>; actionType?: string; actionPayload?: Record<string, unknown> } {
  if (name === 'get_hotel_information') {
    const info = db.prepare('SELECT * FROM hotel_info WHERE id = 1').get() as Record<string, unknown>;
    const services = args.include_services
      ? db.prepare('SELECT id, service_type, name, price, operating_hours, location FROM hotel_services WHERE is_available = 1').all()
      : [];
    return {
      result: {
        hotel_info: info,
        guest_stay: guest,
        bookable_services: services,
      },
    };
  }

  if (name === 'search_local_recommendations') {
    const category = typeof args.category === 'string' ? args.category.trim() : '';
    const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
    let sql = 'SELECT id, name, category, description, location, distance_from_hotel, opening_hours, rating, contact_info FROM local_recommendations WHERE 1=1';
    const params: string[] = [];
    if (category) {
      sql += ' AND LOWER(category) LIKE LOWER(?)';
      params.push(`%${category}%`);
    }
    if (keyword) {
      sql += ' AND (LOWER(name) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?))';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    sql += ' ORDER BY is_featured DESC, rating DESC LIMIT 6';
    const rows = db.prepare(sql).all(...params);
    return {
      result: { recommendations: rows },
      actionType: 'recommendations_fetched',
      actionPayload: { count: rows.length, category: category || 'All' },
    };
  }

  if (name === 'create_service_request') {
    const rawCat = String(args.category_name || 'Room Service').trim();
    const description = String(args.description || '').trim();
    const priorityInput = String(args.priority || 'Normal').trim();
    const validPriorities = ['Low', 'Normal', 'High', 'Urgent'];
    const priority = validPriorities.includes(priorityInput) ? priorityInput : 'Normal';

    if (!description) {
      return { result: { success: false, error: 'Description is required.' } };
    }

    let category = db
      .prepare('SELECT id, name, sla_minutes FROM service_categories WHERE LOWER(name) LIKE LOWER(?) LIMIT 1')
      .get(`%${rawCat}%`) as { id: number; name: string; sla_minutes: number } | undefined;

    if (!category) {
      category = db
        .prepare('SELECT id, name, sla_minutes FROM service_categories ORDER BY id ASC LIMIT 1')
        .get() as { id: number; name: string; sla_minutes: number };
    }

    const insert = db.prepare(`
      INSERT INTO service_requests (guest_id, room_number, category_id, category_name, description, priority, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Pending')
    `).run(guest.guestId, guest.roomNumber, category.id, category.name, description, priority);

    const created = db
      .prepare('SELECT * FROM service_requests WHERE id = ?')
      .get(insert.lastInsertRowid) as Record<string, unknown>;

    return {
      result: {
        success: true,
        request: created,
        estimated_sla_minutes: category.sla_minutes,
      },
      actionType: 'service_request_created',
      actionPayload: created,
    };
  }

  if (name === 'check_service_availability') {
    const query = String(args.service_query || '').trim();
    const date = String(args.booking_date || '').trim();
    const time = String(args.booking_time || '').trim();
    const partySize = Math.max(1, Number(args.party_size || 1));

    const services = db
      .prepare(
        `SELECT * FROM hotel_services WHERE is_available = 1 AND (LOWER(name) LIKE LOWER(?) OR LOWER(service_type) LIKE LOWER(?))`
      )
      .all(`%${query}%`, `%${query}%`) as Array<Record<string, unknown>>;

    if (services.length === 0) {
      const allServices = db
        .prepare('SELECT id, service_type, name, price, operating_hours, capacity_per_slot FROM hotel_services WHERE is_available = 1')
        .all();
      return {
        result: {
          available: false,
          message: `No exact service matched "${query}". Here are available hotel services:`,
          available_services: allServices,
        },
      };
    }

    const service = services[0];
    const existingCount = (
      db
        .prepare(
          `SELECT COALESCE(SUM(party_size), 0) as booked FROM bookings
           WHERE hotel_service_id = ? AND booking_date = ? AND booking_time = ? AND status != 'Cancelled'`
        )
        .get(service.id as number, date, time) as { booked: number }
    ).booked;

    const capacity = Number(service.capacity_per_slot || 10);
    const remaining = Math.max(0, capacity - existingCount);

    return {
      result: {
        available: remaining >= partySize,
        remaining_spots: remaining,
        hotel_service: service,
        requested: { date, time, party_size: partySize },
      },
    };
  }

  if (name === 'create_booking') {
    const serviceId = Number(args.hotel_service_id);
    const date = String(args.booking_date || '').trim();
    const time = String(args.booking_time || '').trim();
    const partySize = Math.max(1, Number(args.party_size || 1));
    const specialRequests = String(args.special_requests || '').trim();

    const service = db
      .prepare('SELECT * FROM hotel_services WHERE id = ? AND is_available = 1')
      .get(serviceId) as Record<string, unknown> | undefined;

    if (!service) {
      return { result: { success: false, error: 'Selected hotel service was not found or is currently unavailable.' } };
    }

    const existingCount = (
      db
        .prepare(
          `SELECT COALESCE(SUM(party_size), 0) as booked FROM bookings
           WHERE hotel_service_id = ? AND booking_date = ? AND booking_time = ? AND status != 'Cancelled'`
        )
        .get(serviceId, date, time) as { booked: number }
    ).booked;

    const capacity = Number(service.capacity_per_slot || 10);
    if (existingCount + partySize > capacity) {
      return {
        result: {
          success: false,
          error: `Insufficient availability at ${time} on ${date}. Remaining spots: ${Math.max(0, capacity - existingCount)}.`,
        },
      };
    }

    const code = `AUR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const totalAmount = Number(service.price || 0) * (service.service_type === 'Restaurant' || service.service_type === 'Spa' ? partySize : 1);

    const insert = db.prepare(`
      INSERT INTO bookings (
        guest_id, hotel_service_id, booking_type, service_name, booking_date, booking_time,
        party_size, special_requests, total_amount, confirmation_code, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')
    `).run(
      guest.guestId,
      serviceId,
      String(service.service_type),
      String(service.name),
      date,
      time,
      partySize,
      specialRequests,
      totalAmount,
      code
    );

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
    return {
      result: { success: true, booking },
      actionType: 'booking_confirmed',
      actionPayload: booking,
    };
  }

  return { result: { error: `Unknown tool: ${name}` } };
}

function runRuleBasedFallback(message: string, guest: GuestContext): ConciergeReply {
  const lower = message.toLowerCase();
  const info = db.prepare('SELECT * FROM hotel_info WHERE id = 1').get() as Record<string, string>;

  if (lower.includes('breakfast')) {
    return {
      reply: `Breakfast is served daily from ${info.breakfast_hours}. Would you like me to reserve a table for you tomorrow morning?`,
      actionType: 'hotel_info',
      actionPayload: null,
      engine: 'rule-based-fallback',
    };
  }

  if (lower.includes('wifi') || lower.includes('wi-fi') || lower.includes('internet')) {
    return {
      reply: `Complimentary high-speed Wi-Fi is available on the "${info.wifi_network}" network using your room number (${guest.roomNumber}) and last name.`,
      actionType: 'hotel_info',
      actionPayload: null,
      engine: 'rule-based-fallback',
    };
  }

  if (lower.includes('towel') || lower.includes('clean') || lower.includes('housekeeping') || lower.includes('laundry') || lower.includes('wake')) {
    let categoryName = 'Room Cleaning';
    if (lower.includes('towel')) categoryName = 'Extra Towels';
    else if (lower.includes('laundry')) categoryName = 'Laundry';
    else if (lower.includes('wake')) categoryName = 'Wake-up Calls';

    const toolRes = executeToolCall(
      'create_service_request',
      { category_name: categoryName, description: message, priority: 'Normal' },
      guest
    );
    const created = toolRes.actionPayload as Record<string, unknown>;
    return {
      reply: `I have logged a ${categoryName} request (#${created.id}) for Room ${guest.roomNumber}. Our hospitality team has been notified and will attend to this promptly.`,
      actionType: 'service_request_created',
      actionPayload: created,
      engine: 'rule-based-fallback',
    };
  }

  if (lower.includes('mall') || lower.includes('shop') || lower.includes('attraction') || lower.includes('tourist') || lower.includes('restaurant') || lower.includes('eat')) {
    let category = '';
    if (lower.includes('mall') || lower.includes('shop')) category = 'Shopping Malls';
    else if (lower.includes('attraction') || lower.includes('tourist') || lower.includes('museum')) category = 'Tourist Attractions';
    else if (lower.includes('restaurant') || lower.includes('eat')) category = 'Restaurants';

    const toolRes = executeToolCall('search_local_recommendations', { category }, guest);
    const recs = (toolRes.result.recommendations as Array<Record<string, unknown>>) || [];
    const lines = recs
      .slice(0, 3)
      .map((r) => `- **${r.name}** (${r.distance_from_hotel}) — ${r.description}`)
      .join('\n');
    return {
      reply: `Here are curated recommendations near ${info.hotel_name}:\n\n${lines}\n\nLet me know if you would like directions or a reservation.`,
      actionType: 'recommendations_fetched',
      actionPayload: toolRes.actionPayload || null,
      engine: 'rule-based-fallback',
    };
  }

  if (lower.includes('checkout') || lower.includes('late check')) {
    return {
      reply: `Standard check-out is ${info.check_out_time}. We offer a Late Checkout Extension until 15:00 ($85, subject to suite availability). You can confirm it on the Bookings page or let me know your preferred checkout time.`,
      actionType: 'hotel_info',
      actionPayload: null,
      engine: 'rule-based-fallback',
    };
  }

  if (lower.includes('airport') || lower.includes('transfer') || lower.includes('transport') || lower.includes('book') || lower.includes('spa')) {
    return {
      reply: `I can arrange a Private Executive Sedan airport transfer ($115), dining at Lumen Waterfront Bistro, or Thermal Stone Spa sessions. Please share your preferred date, time, and party size (for example: "Book Lumen Bistro tonight at 19:30 for 2"), or use the Bookings tab to confirm directly.`,
      actionType: 'booking_prompt',
      actionPayload: null,
      engine: 'rule-based-fallback',
    };
  }

  return {
    reply: `Welcome, ${guest.fullName}. I am your 24/7 concierge for Room ${guest.roomNumber} (${guest.roomType}). I can assist with housekeeping or extra towels, restaurant and spa reservations, airport transfers, late checkout, and local recommendations around the harbor.`,
    actionType: '',
    actionPayload: null,
    engine: 'rule-based-fallback',
  };
}

export async function generateConciergeResponse(
  conversationId: number,
  userMessage: string,
  guest: GuestContext
): Promise<ConciergeReply> {
  const ai = getGeminiClient();
  if (!ai) {
    return runRuleBasedFallback(userMessage, guest);
  }

  const historyRows = db
    .prepare(
      `SELECT sender, content FROM chatbot_messages
       WHERE conversation_id = ?
       ORDER BY id DESC LIMIT 12`
    )
    .all(conversationId) as Array<{ sender: string; content: string }>;

  const orderedHistory = historyRows.reverse();
  const today = new Date().toISOString().slice(0, 10);
  const hotelInfo = db.prepare('SELECT * FROM hotel_info WHERE id = 1').get() as Record<string, string>;

  const systemInstruction = `You are the refined, warm, and highly capable 24/7 AI Concierge at ${hotelInfo.hotel_name} (${hotelInfo.address}).
You are assisting ${guest.fullName} staying in Room ${guest.roomNumber} (${guest.roomType}), check-in ${guest.checkInDate}, check-out ${guest.checkOutDate}, loyalty tier: ${guest.loyaltyTier}.
Today's date is ${today}.

Operational rules:
1. Be gracious, concise, and practical—never robotic or overly verbose.
2. When a guest asks for room items, cleaning, laundry, maintenance, wake-up calls, or room service, call \`create_service_request\` immediately with accurate details.
3. When a guest wants to book a restaurant, spa treatment, airport transfer, facility, or late checkout:
   - First check if they supplied date, time, and party size. If missing, ask polite follow-up questions to gather them.
   - Always call \`check_service_availability\` before booking.
   - Only call \`create_booking\` when availability is confirmed and the guest's intent/details are clear.
   - Only confirm a booking after \`create_booking\` succeeds and cite the exact confirmation code returned by the backend.
4. For hotel questions (breakfast, check-in/out, Wi-Fi), call \`get_hotel_information\`.
5. For nearby dining, shopping, attractions, transit, or emergencies, call \`search_local_recommendations\`.`;

  const contents: Content[] = orderedHistory.map((m) => ({
    role: m.sender === 'guest' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));

  if (contents.length === 0 || contents[contents.length - 1].parts?.[0]?.text !== userMessage) {
    contents.push({ role: 'user', parts: [{ text: userMessage }] });
  }

  const tools = [
    {
      functionDeclarations: [
        createServiceRequestDecl,
        checkAvailabilityDecl,
        createBookingDecl,
        searchRecommendationsDecl,
        getHotelInfoDecl,
      ],
    },
  ];

  let lastActionType = '';
  let lastActionPayload: Record<string, unknown> | null = null;

  try {
    let response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        tools,
      },
    });

    // Up to 4 multi-step tool iterations
    for (let step = 0; step < 4; step++) {
      const calls = response.functionCalls;
      if (!calls || calls.length === 0) {
        break;
      }

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const functionResponseParts = calls.map((call) => {
        const executed = executeToolCall(
          call.name || '',
          (call.args || {}) as Record<string, unknown>,
          guest
        );
        if (executed.actionType) {
          lastActionType = executed.actionType;
          lastActionPayload = executed.actionPayload || null;
        }
        return {
          functionResponse: {
            id: call.id,
            name: call.name || '',
            response: executed.result,
          },
        };
      });

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });

      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          tools,
        },
      });
    }

    const text = (response.text || '').trim();
    if (!text) {
      return runRuleBasedFallback(userMessage, guest);
    }

    return {
      reply: text,
      actionType: lastActionType,
      actionPayload: lastActionPayload,
      engine: 'gemini-4-hydrogen',
    };
  } catch (err) {
    console.error('Gemini Concierge error:', err);
    throw err;
  }
}
