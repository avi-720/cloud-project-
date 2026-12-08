import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  chatRateLimiter,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireGuest,
  signJwt,
  verifyPassword,
} from './server/auth.ts';
import { generateConciergeResponse, type GuestContext } from './server/concierge.ts';
import { db, initDatabase } from './server/db.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'aurelia-concierge-api' });
});

// Public hotel overview, rooms, services, and recommendations
app.get('/api/hotel-info', (_req: Request, res: Response) => {
  const info = db.prepare('SELECT * FROM hotel_info WHERE id = 1').get();
  res.json(info);
});

app.get('/api/rooms', (_req: Request, res: Response) => {
  const rooms = db.prepare('SELECT * FROM hotel_rooms ORDER BY floor ASC, room_number ASC').all();
  res.json(rooms);
});

app.get('/api/service-categories', (_req: Request, res: Response) => {
  const categories = db.prepare('SELECT * FROM service_categories ORDER BY id ASC').all();
  res.json(categories);
});

app.get('/api/services', (req: Request, res: Response) => {
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const time = typeof req.query.time === 'string' ? req.query.time.trim() : '';

  const services = type
    ? db.prepare('SELECT * FROM hotel_services WHERE is_available = 1 AND service_type = ? ORDER BY id ASC').all(type)
    : db.prepare('SELECT * FROM hotel_services WHERE is_available = 1 ORDER BY service_type ASC, id ASC').all();

  if (date && time) {
    const enriched = (services as Array<Record<string, unknown>>).map((svc) => {
      const booked = (
        db
          .prepare(
            `SELECT COALESCE(SUM(party_size), 0) as total FROM bookings
             WHERE hotel_service_id = ? AND booking_date = ? AND booking_time = ? AND status != 'Cancelled'`
          )
          .get(svc.id as number, date, time) as { total: number }
      ).total;
      const remaining = Math.max(0, Number(svc.capacity_per_slot) - booked);
      return { ...svc, remaining_spots: remaining };
    });
    res.json(enriched);
    return;
  }

  res.json(services);
});

app.get('/api/recommendations', (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let sql = 'SELECT * FROM local_recommendations WHERE 1=1';
  const params: string[] = [];
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (q) {
    sql += ' AND (LOWER(name) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?) OR LOWER(location) LIKE LOWER(?))';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY is_featured DESC, rating DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/recommendations/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const item = db.prepare('SELECT * FROM local_recommendations WHERE id = ?').get(id);
  if (!item) {
    res.status(404).json({ error: 'Recommendation not found.' });
    return;
  }
  res.json(item);
});

// ======================== AUTHENTICATION ========================

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { full_name, email, password, phone, nationality, room_id, check_in_date, check_out_date, preferences } = req.body || {};

  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    res.status(400).json({ error: 'Full name is required (minimum 2 characters).' });
    return;
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'A valid email address is required.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let selectedRoom = room_id
    ? (db.prepare('SELECT * FROM hotel_rooms WHERE id = ?').get(Number(room_id)) as Record<string, unknown> | undefined)
    : undefined;
  if (!selectedRoom) {
    selectedRoom = db
      .prepare("SELECT * FROM hotel_rooms WHERE status = 'Available' ORDER BY id ASC LIMIT 1")
      .get() as Record<string, unknown> | undefined;
  }
  if (!selectedRoom) {
    selectedRoom = db.prepare('SELECT * FROM hotel_rooms ORDER BY id ASC LIMIT 1').get() as Record<string, unknown>;
  }

  const today = new Date();
  const defaultCheckIn = today.toISOString().slice(0, 10);
  const defaultCheckOut = new Date(today.getTime() + 3 * 86400_000).toISOString().slice(0, 10);

  const passwordHash = hashPassword(password);
  const userInsert = db
    .prepare(`INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, 'guest')`)
    .run(normalizedEmail, passwordHash, full_name.trim());
  const userId = Number(userInsert.lastInsertRowid);

  const guestInsert = db
    .prepare(
      `INSERT INTO guests (user_id, room_id, phone, nationality, check_in_date, check_out_date, loyalty_tier, preferences)
       VALUES (?, ?, ?, ?, ?, ?, 'Signature', ?)`
    )
    .run(
      userId,
      selectedRoom ? Number(selectedRoom.id) : null,
      typeof phone === 'string' ? phone.trim() : '',
      typeof nationality === 'string' ? nationality.trim() : '',
      typeof check_in_date === 'string' && check_in_date ? check_in_date : defaultCheckIn,
      typeof check_out_date === 'string' && check_out_date ? check_out_date : defaultCheckOut,
      typeof preferences === 'string' ? preferences.trim() : ''
    );
  const guestId = Number(guestInsert.lastInsertRowid);

  if (selectedRoom) {
    db.prepare("UPDATE hotel_rooms SET status = 'Occupied', updated_at = datetime('now') WHERE id = ?").run(
      Number(selectedRoom.id)
    );
  }

  // Create an initial welcome concierge conversation
  const convInsert = db
    .prepare(`INSERT INTO chatbot_conversations (guest_id, title) VALUES (?, 'Stay Concierge')`)
    .run(guestId);
  db.prepare(
    `INSERT INTO chatbot_messages (conversation_id, sender, content) VALUES (?, 'assistant', ?)`
  ).run(
    Number(convInsert.lastInsertRowid),
    `Welcome to The Aurelia Grand, ${full_name.trim()}. Your ${selectedRoom ? `${selectedRoom.room_type} (Room ${selectedRoom.room_number})` : 'suite'} is prepared. Ask me anytime for housekeeping, dining reservations, spa sessions, airport transfers, or local neighborhood insights.`
  );

  const token = signJwt({
    userId,
    email: normalizedEmail,
    role: 'guest',
    guestId,
  });

  res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      full_name: full_name.trim(),
      role: 'guest',
      guest_id: guestId,
      room_number: selectedRoom?.room_number || '408',
    },
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db
    .prepare('SELECT id, email, password_hash, full_name, role, is_active FROM users WHERE email = ?')
    .get(normalizedEmail) as
    | { id: number; email: string; password_hash: string; full_name: string; role: 'guest' | 'admin' | 'staff'; is_active: number }
    | undefined;

  if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const guest = db.prepare('SELECT id, room_id FROM guests WHERE user_id = ?').get(user.id) as
    | { id: number; room_id: number | null }
    | undefined;
  const room = guest?.room_id
    ? (db.prepare('SELECT room_number FROM hotel_rooms WHERE id = ?').get(guest.room_id) as { room_number: string } | undefined)
    : undefined;

  const token = signJwt({
    userId: user.id,
    email: user.email,
    role: user.role,
    guestId: guest?.id,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      guest_id: guest?.id || null,
      room_number: room?.room_number || null,
    },
  });
});

app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  res.json({
    hasAdminAccount: Boolean(adminRow),
    envPasscodeConfigured: Boolean(envPasscode && envPasscode.length > 0),
  });
});

app.post('/api/auth/admin-claim', (req: Request, res: Response) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    res.status(403).json({ error: 'Admin access is managed by environment passcode.' });
    return;
  }

  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (existingAdmin) {
    res.status(409).json({ error: 'An administrator account has already been claimed.' });
    return;
  }

  const { full_name, email, password } = req.body || {};
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    res.status(400).json({ error: 'Administrator full name is required.' });
    return;
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Valid administrator email is required.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = hashPassword(password);
  const insert = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, role, staff_department) VALUES (?, ?, ?, 'admin', 'Executive Operations')`
    )
    .run(normalizedEmail, passwordHash, full_name.trim());
  const userId = Number(insert.lastInsertRowid);

  const token = signJwt({
    userId,
    email: normalizedEmail,
    role: 'admin',
  });

  res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      full_name: full_name.trim(),
      role: 'admin',
      guest_id: null,
      room_number: null,
    },
  });
});

app.post('/api/auth/admin-login', (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!password || typeof password !== 'string') {
    res.status(400).json({ error: 'Password or staff passcode is required.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0 && password === envPasscode) {
    let admin = db
      .prepare("SELECT id, email, full_name, role FROM users WHERE role = 'admin' LIMIT 1")
      .get() as { id: number; email: string; full_name: string; role: 'admin' } | undefined;

    if (!admin) {
      const targetEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : 'admin@aureliagrand.com';
      const insert = db
        .prepare(
          `INSERT INTO users (email, password_hash, full_name, role, staff_department) VALUES (?, ?, 'Hotel Administrator', 'admin', 'Executive Operations')`
        )
        .run(targetEmail, hashPassword(envPasscode));
      admin = { id: Number(insert.lastInsertRowid), email: targetEmail, full_name: 'Hotel Administrator', role: 'admin' };
    }

    const token = signJwt({ userId: admin.id, email: admin.email, role: 'admin' });
    res.json({ token, user: { ...admin, guest_id: null, room_number: null } });
    return;
  }

  if (!email || typeof email !== 'string') {
    res.status(400).json({ error: 'Staff email and password are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const staff = db
    .prepare("SELECT id, email, password_hash, full_name, role, is_active FROM users WHERE email = ? AND role IN ('admin', 'staff')")
    .get(normalizedEmail) as
    | { id: number; email: string; password_hash: string; full_name: string; role: 'admin' | 'staff'; is_active: number }
    | undefined;

  if (!staff || !staff.is_active || !verifyPassword(password, staff.password_hash)) {
    res.status(401).json({ error: 'Invalid staff credentials.' });
    return;
  }

  const token = signJwt({ userId: staff.id, email: staff.email, role: staff.role });
  res.json({
    token,
    user: {
      id: staff.id,
      email: staff.email,
      full_name: staff.full_name,
      role: staff.role,
      guest_id: null,
      room_number: null,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = db
    .prepare('SELECT id, email, full_name, role, staff_department, created_at FROM users WHERE id = ?')
    .get(req.auth!.userId) as Record<string, unknown> | undefined;

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  let guestInfo: Record<string, unknown> | null = null;
  if (req.auth!.guestId) {
    guestInfo = db
      .prepare(
        `SELECT g.*, r.room_number, r.room_type, r.floor, r.rate_per_night, r.amenities_json
         FROM guests g
         LEFT JOIN hotel_rooms r ON g.room_id = r.id
         WHERE g.id = ?`
      )
      .get(req.auth!.guestId) as Record<string, unknown>;
  }

  res.json({ user, guest: guestInfo });
});

// ======================== GUEST PORTAL ========================

function getGuestContext(guestId: number): GuestContext | null {
  const row = db
    .prepare(
      `SELECT g.id as guestId, u.full_name as fullName, COALESCE(r.room_number, 'Unassigned') as roomNumber,
              COALESCE(r.room_type, 'Luxury Suite') as roomType, g.check_in_date as checkInDate,
              g.check_out_date as checkOutDate, g.loyalty_tier as loyaltyTier
       FROM guests g
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       WHERE g.id = ?`
    )
    .get(guestId) as GuestContext | undefined;
  return row || null;
}

app.get('/api/guest/dashboard', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const guestId = req.auth!.guestId!;
  const profile = db
    .prepare(
      `SELECT g.*, u.full_name, u.email, r.room_number, r.room_type, r.floor, r.rate_per_night, r.amenities_json
       FROM guests g
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       WHERE g.id = ?`
    )
    .get(guestId);

  const activeRequests = db
    .prepare(
      `SELECT * FROM service_requests WHERE guest_id = ? AND status IN ('Pending', 'Accepted', 'In Progress')
       ORDER BY id DESC LIMIT 5`
    )
    .all(guestId);

  const upcomingBookings = db
    .prepare(
      `SELECT * FROM bookings WHERE guest_id = ? AND status IN ('Pending', 'Confirmed')
       ORDER BY booking_date ASC, booking_time ASC LIMIT 5`
    )
    .all(guestId);

  const stats = {
    totalRequests: (
      db.prepare('SELECT COUNT(*) as c FROM service_requests WHERE guest_id = ?').get(guestId) as { c: number }
    ).c,
    activeRequests: (
      db
        .prepare("SELECT COUNT(*) as c FROM service_requests WHERE guest_id = ? AND status IN ('Pending', 'Accepted', 'In Progress')")
        .get(guestId) as { c: number }
    ).c,
    confirmedBookings: (
      db.prepare("SELECT COUNT(*) as c FROM bookings WHERE guest_id = ? AND status = 'Confirmed'").get(guestId) as { c: number }
    ).c,
  };

  const hotelInfo = db.prepare('SELECT * FROM hotel_info WHERE id = 1').get();
  const featuredRecommendations = db
    .prepare('SELECT * FROM local_recommendations WHERE is_featured = 1 ORDER BY rating DESC LIMIT 3')
    .all();

  res.json({
    profile,
    stats,
    activeRequests,
    upcomingBookings,
    hotelInfo,
    featuredRecommendations,
  });
});

app.get('/api/guest/profile', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const profile = db
    .prepare(
      `SELECT g.*, u.full_name, u.email, r.room_number, r.room_type, r.floor, r.rate_per_night, r.amenities_json
       FROM guests g
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       WHERE g.id = ?`
    )
    .get(req.auth!.guestId!);
  res.json(profile);
});

app.put('/api/guest/profile', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const { full_name, phone, nationality, preferences } = req.body || {};
  const guestId = req.auth!.guestId!;
  const userId = req.auth!.userId;

  if (typeof full_name === 'string' && full_name.trim().length >= 2) {
    db.prepare("UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE id = ?").run(full_name.trim(), userId);
  }
  db.prepare(
    `UPDATE guests SET phone = COALESCE(?, phone), nationality = COALESCE(?, nationality),
     preferences = COALESCE(?, preferences), updated_at = datetime('now') WHERE id = ?`
  ).run(
    typeof phone === 'string' ? phone.trim() : null,
    typeof nationality === 'string' ? nationality.trim() : null,
    typeof preferences === 'string' ? preferences.trim() : null,
    guestId
  );

  const updated = db
    .prepare(
      `SELECT g.*, u.full_name, u.email, r.room_number, r.room_type, r.floor, r.rate_per_night, r.amenities_json
       FROM guests g
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       WHERE g.id = ?`
    )
    .get(guestId);
  res.json(updated);
});

app.get('/api/guest/feedback', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const items = db
    .prepare('SELECT * FROM feedback WHERE guest_id = ? ORDER BY id DESC')
    .all(req.auth!.guestId!);
  res.json(items);
});

app.post('/api/guest/feedback', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const { rating, category, comment } = req.body || {};
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    return;
  }
  if (!comment || typeof comment !== 'string' || comment.trim().length < 5) {
    res.status(400).json({ error: 'Please share a brief comment (at least 5 characters).' });
    return;
  }

  const insert = db
    .prepare(`INSERT INTO feedback (guest_id, rating, category, comment) VALUES (?, ?, ?, ?)`)
    .run(req.auth!.guestId!, numRating, typeof category === 'string' && category.trim() ? category.trim() : 'Overall Stay', comment.trim());

  const created = db.prepare('SELECT * FROM feedback WHERE id = ?').get(insert.lastInsertRowid);
  res.status(201).json(created);
});

// ======================== SERVICE REQUESTS ========================

app.post('/api/requests', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const { category_id, description, priority } = req.body || {};
  const guestId = req.auth!.guestId!;
  const ctx = getGuestContext(guestId);
  if (!ctx) {
    res.status(404).json({ error: 'Guest profile not found.' });
    return;
  }

  const cat = db.prepare('SELECT * FROM service_categories WHERE id = ?').get(Number(category_id)) as
    | { id: number; name: string }
    | undefined;
  if (!cat) {
    res.status(400).json({ error: 'Valid service category is required.' });
    return;
  }
  if (!description || typeof description !== 'string' || description.trim().length < 3) {
    res.status(400).json({ error: 'Please describe your service request.' });
    return;
  }

  const validPriorities = ['Low', 'Normal', 'High', 'Urgent'];
  const safePriority = validPriorities.includes(priority) ? priority : 'Normal';

  const insert = db
    .prepare(
      `INSERT INTO service_requests (guest_id, room_number, category_id, category_name, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(guestId, ctx.roomNumber, cat.id, cat.name, description.trim(), safePriority);

  const created = db.prepare('SELECT * FROM service_requests WHERE id = ?').get(insert.lastInsertRowid);
  res.status(201).json(created);
});

app.get('/api/requests', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const guestId = req.auth!.guestId!;
  const rows =
    status && status !== 'All'
      ? db
          .prepare('SELECT * FROM service_requests WHERE guest_id = ? AND status = ? ORDER BY id DESC')
          .all(guestId, status)
      : db.prepare('SELECT * FROM service_requests WHERE guest_id = ? ORDER BY id DESC').all(guestId);
  res.json(rows);
});

app.get('/api/requests/:id', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const row = db
    .prepare('SELECT * FROM service_requests WHERE id = ? AND guest_id = ?')
    .get(Number(req.params.id), req.auth!.guestId!);
  if (!row) {
    res.status(404).json({ error: 'Service request not found.' });
    return;
  }
  res.json(row);
});

app.put('/api/requests/:id/cancel', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM service_requests WHERE id = ? AND guest_id = ?')
    .get(id, req.auth!.guestId!) as { status: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Service request not found.' });
    return;
  }
  if (existing.status === 'Completed' || existing.status === 'Cancelled') {
    res.status(400).json({ error: `Cannot cancel a request that is already ${existing.status}.` });
    return;
  }

  db.prepare("UPDATE service_requests SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
  const updated = db.prepare('SELECT * FROM service_requests WHERE id = ?').get(id);
  res.json(updated);
});

// ======================== BOOKINGS ========================

app.post('/api/bookings', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const { hotel_service_id, booking_date, booking_time, party_size, special_requests } = req.body || {};
  const guestId = req.auth!.guestId!;

  const service = db
    .prepare('SELECT * FROM hotel_services WHERE id = ? AND is_available = 1')
    .get(Number(hotel_service_id)) as Record<string, unknown> | undefined;
  if (!service) {
    res.status(400).json({ error: 'Selected hotel service is unavailable.' });
    return;
  }
  if (!booking_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(booking_date))) {
    res.status(400).json({ error: 'Valid booking date (YYYY-MM-DD) is required.' });
    return;
  }
  if (!booking_time || typeof booking_time !== 'string') {
    res.status(400).json({ error: 'Valid booking time is required.' });
    return;
  }
  const size = Math.max(1, Math.min(20, Number(party_size || 1)));

  const booked = (
    db
      .prepare(
        `SELECT COALESCE(SUM(party_size), 0) as total FROM bookings
         WHERE hotel_service_id = ? AND booking_date = ? AND booking_time = ? AND status != 'Cancelled'`
      )
      .get(Number(service.id), String(booking_date), String(booking_time)) as { total: number }
  ).total;

  const capacity = Number(service.capacity_per_slot || 10);
  if (booked + size > capacity) {
    res.status(409).json({
      error: `Selected time slot is at capacity. Remaining spots: ${Math.max(0, capacity - booked)}.`,
    });
    return;
  }

  const code = `AUR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const totalAmount =
    Number(service.price || 0) * (service.service_type === 'Restaurant' || service.service_type === 'Spa' ? size : 1);

  const insert = db
    .prepare(
      `INSERT INTO bookings (
        guest_id, hotel_service_id, booking_type, service_name, booking_date, booking_time,
        party_size, special_requests, total_amount, confirmation_code, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')`
    )
    .run(
      guestId,
      Number(service.id),
      String(service.service_type),
      String(service.name),
      String(booking_date),
      String(booking_time),
      size,
      typeof special_requests === 'string' ? special_requests.trim() : '',
      totalAmount,
      code
    );

  const created = db.prepare('SELECT * FROM bookings WHERE id = ?').get(insert.lastInsertRowid);
  res.status(201).json(created);
});

app.get('/api/bookings', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM bookings WHERE guest_id = ? ORDER BY booking_date DESC, id DESC')
    .all(req.auth!.guestId!);
  res.json(rows);
});

app.get('/api/bookings/:id', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const row = db
    .prepare('SELECT * FROM bookings WHERE id = ? AND guest_id = ?')
    .get(Number(req.params.id), req.auth!.guestId!);
  if (!row) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  res.json(row);
});

app.put('/api/bookings/:id/cancel', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM bookings WHERE id = ? AND guest_id = ?')
    .get(id, req.auth!.guestId!) as { status: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  if (existing.status === 'Completed' || existing.status === 'Cancelled') {
    res.status(400).json({ error: `Cannot cancel a booking that is already ${existing.status}.` });
    return;
  }

  db.prepare("UPDATE bookings SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
  res.json(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
});

// ======================== AI CONCIERGE CHAT ========================

function getOrCreateGuestConversation(guestId: number): number {
  const existing = db
    .prepare('SELECT id FROM chatbot_conversations WHERE guest_id = ? ORDER BY id DESC LIMIT 1')
    .get(guestId) as { id: number } | undefined;
  if (existing) return existing.id;

  const insert = db
    .prepare(`INSERT INTO chatbot_conversations (guest_id, title) VALUES (?, 'Stay Concierge')`)
    .run(guestId);
  return Number(insert.lastInsertRowid);
}

app.get('/api/chat/history', requireGuest, (req: AuthenticatedRequest, res: Response) => {
  const convId = getOrCreateGuestConversation(req.auth!.guestId!);
  const messages = db
    .prepare('SELECT * FROM chatbot_messages WHERE conversation_id = ? ORDER BY id ASC')
    .all(convId);
  res.json({ conversationId: convId, messages });
});

app.post('/api/chat', requireGuest, chatRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { message } = req.body || {};
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    res.status(400).json({ error: 'Message text is required.' });
    return;
  }
  if (message.trim().length > 1200) {
    res.status(400).json({ error: 'Message exceeds 1200 character limit.' });
    return;
  }

  const guestId = req.auth!.guestId!;
  const ctx = getGuestContext(guestId);
  if (!ctx) {
    res.status(404).json({ error: 'Guest profile not found.' });
    return;
  }

  const convId = getOrCreateGuestConversation(guestId);
  const cleanMessage = message.trim();

  const userMsgInsert = db
    .prepare(`INSERT INTO chatbot_messages (conversation_id, sender, content) VALUES (?, 'guest', ?)`)
    .run(convId, cleanMessage);

  try {
    const result = await generateConciergeResponse(convId, cleanMessage, ctx);
    const botInsert = db
      .prepare(
        `INSERT INTO chatbot_messages (conversation_id, sender, content, action_type, action_payload)
         VALUES (?, 'assistant', ?, ?, ?)`
      )
      .run(
        convId,
        result.reply,
        result.actionType || '',
        result.actionPayload ? JSON.stringify(result.actionPayload) : ''
      );

    const userMsg = db.prepare('SELECT * FROM chatbot_messages WHERE id = ?').get(userMsgInsert.lastInsertRowid);
    const assistantMsg = db.prepare('SELECT * FROM chatbot_messages WHERE id = ?').get(botInsert.lastInsertRowid);

    res.json({
      conversationId: convId,
      engine: result.engine,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'AI service unavailable';
    res.status(502).json({
      error: `Concierge AI upstream error: ${errMsg}. Please verify your Gemini API key in Settings > Secrets or retry shortly.`,
    });
  }
});

// ======================== ADMIN DASHBOARD & CRUD ========================

app.get('/api/admin/dashboard', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const totalGuests = (db.prepare('SELECT COUNT(*) as c FROM guests').get() as { c: number }).c;
  const activeRequests = (
    db
      .prepare("SELECT COUNT(*) as c FROM service_requests WHERE status IN ('Pending', 'Accepted', 'In Progress')")
      .get() as { c: number }
  ).c;
  const completedRequests = (
    db.prepare("SELECT COUNT(*) as c FROM service_requests WHERE status = 'Completed'").get() as { c: number }
  ).c;
  const pendingBookings = (
    db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status IN ('Pending', 'Confirmed')").get() as { c: number }
  ).c;
  const totalRecommendations = (
    db.prepare('SELECT COUNT(*) as c FROM local_recommendations').get() as { c: number }
  ).c;
  const occupiedRooms = (
    db.prepare("SELECT COUNT(*) as c FROM hotel_rooms WHERE status = 'Occupied'").get() as { c: number }
  ).c;
  const totalRooms = (db.prepare('SELECT COUNT(*) as c FROM hotel_rooms').get() as { c: number }).c;

  const recentRequests = db
    .prepare(
      `SELECT sr.*, u.full_name as guest_name
       FROM service_requests sr
       JOIN guests g ON sr.guest_id = g.id
       JOIN users u ON g.user_id = u.id
       ORDER BY sr.id DESC LIMIT 6`
    )
    .all();

  const recentBookings = db
    .prepare(
      `SELECT b.*, u.full_name as guest_name
       FROM bookings b
       JOIN guests g ON b.guest_id = g.id
       JOIN users u ON g.user_id = u.id
       ORDER BY b.id DESC LIMIT 6`
    )
    .all();

  const requestsByCategory = db
    .prepare(
      `SELECT category_name as category, COUNT(*) as count
       FROM service_requests GROUP BY category_name ORDER BY count DESC`
    )
    .all();

  res.json({
    metrics: {
      totalGuests,
      activeRequests,
      completedRequests,
      pendingBookings,
      totalRecommendations,
      occupiedRooms,
      totalRooms,
    },
    recentRequests,
    recentBookings,
    requestsByCategory,
  });
});

app.get('/api/admin/guests', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT g.*, u.full_name, u.email, u.is_active, r.room_number, r.room_type
       FROM guests g
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       ORDER BY g.id DESC`
    )
    .all();
  res.json(rows);
});

app.put('/api/admin/guests/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { room_id, loyalty_tier, vip_notes, check_out_date } = req.body || {};
  db.prepare(
    `UPDATE guests SET room_id = COALESCE(?, room_id), loyalty_tier = COALESCE(?, loyalty_tier),
     vip_notes = COALESCE(?, vip_notes), check_out_date = COALESCE(?, check_out_date),
     updated_at = datetime('now') WHERE id = ?`
  ).run(
    room_id ? Number(room_id) : null,
    typeof loyalty_tier === 'string' ? loyalty_tier : null,
    typeof vip_notes === 'string' ? vip_notes : null,
    typeof check_out_date === 'string' ? check_out_date : null,
    id
  );
  res.json(db.prepare('SELECT * FROM guests WHERE id = ?').get(id));
});

app.get('/api/admin/requests', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT sr.*, u.full_name as guest_name, u.email as guest_email
       FROM service_requests sr
       JOIN guests g ON sr.guest_id = g.id
       JOIN users u ON g.user_id = u.id
       ORDER BY sr.id DESC`
    )
    .all();
  res.json(rows);
});

app.put('/api/admin/requests/:id/status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { status, assigned_staff } = req.body || {};
  const allowed = ['Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid request status.' });
    return;
  }
  db.prepare(
    `UPDATE service_requests SET status = ?, assigned_staff = COALESCE(?, assigned_staff), updated_at = datetime('now') WHERE id = ?`
  ).run(status, typeof assigned_staff === 'string' ? assigned_staff.trim() : null, id);

  const updated = db.prepare('SELECT * FROM service_requests WHERE id = ?').get(id);
  if (!updated) {
    res.status(404).json({ error: 'Service request not found.' });
    return;
  }
  res.json(updated);
});

app.get('/api/admin/bookings', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT b.*, u.full_name as guest_name, u.email as guest_email, r.room_number
       FROM bookings b
       JOIN guests g ON b.guest_id = g.id
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       ORDER BY b.booking_date DESC, b.id DESC`
    )
    .all();
  res.json(rows);
});

app.put('/api/admin/bookings/:id/status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  const allowed = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid booking status.' });
    return;
  }
  db.prepare("UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  res.json(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
});

app.get('/api/admin/services', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  res.json(db.prepare('SELECT * FROM hotel_services ORDER BY service_type ASC, id ASC').all());
});

app.post('/api/admin/services', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { service_type, name, description, price, duration_minutes, capacity_per_slot, operating_hours, location } =
    req.body || {};
  if (!service_type || !name || !description) {
    res.status(400).json({ error: 'Service type, name, and description are required.' });
    return;
  }
  const insert = db
    .prepare(
      `INSERT INTO hotel_services (service_type, name, description, price, duration_minutes, capacity_per_slot, operating_hours, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      service_type,
      name.trim(),
      description.trim(),
      Number(price || 0),
      Number(duration_minutes || 60),
      Number(capacity_per_slot || 10),
      operating_hours || '08:00 - 22:00',
      location || 'Main Building'
    );
  res.status(201).json(db.prepare('SELECT * FROM hotel_services WHERE id = ?').get(insert.lastInsertRowid));
});

app.put('/api/admin/services/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { is_available, price, capacity_per_slot, operating_hours } = req.body || {};
  db.prepare(
    `UPDATE hotel_services SET is_available = COALESCE(?, is_available), price = COALESCE(?, price),
     capacity_per_slot = COALESCE(?, capacity_per_slot), operating_hours = COALESCE(?, operating_hours),
     updated_at = datetime('now') WHERE id = ?`
  ).run(
    typeof is_available === 'boolean' ? (is_available ? 1 : 0) : null,
    typeof price === 'number' ? price : null,
    typeof capacity_per_slot === 'number' ? capacity_per_slot : null,
    typeof operating_hours === 'string' ? operating_hours : null,
    id
  );
  res.json(db.prepare('SELECT * FROM hotel_services WHERE id = ?').get(id));
});

app.get('/api/admin/recommendations', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  res.json(db.prepare('SELECT * FROM local_recommendations ORDER BY id DESC').all());
});

app.post('/api/admin/recommendations', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { name, description, category, location, distance_from_hotel, opening_hours, rating, contact_info, is_featured } =
    req.body || {};
  if (!name || !description || !category || !location) {
    res.status(400).json({ error: 'Name, description, category, and location are required.' });
    return;
  }
  const insert = db
    .prepare(
      `INSERT INTO local_recommendations (name, description, category, location, distance_from_hotel, opening_hours, rating, contact_info, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name.trim(),
      description.trim(),
      category,
      location.trim(),
      distance_from_hotel || '0.5 km',
      opening_hours || '09:00 - 21:00',
      Number(rating || 4.7),
      contact_info || '+1 (555) 234-0000',
      is_featured ? 1 : 0
    );
  res.status(201).json(db.prepare('SELECT * FROM local_recommendations WHERE id = ?').get(insert.lastInsertRowid));
});

app.put('/api/admin/recommendations/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { name, description, category, location, distance_from_hotel, opening_hours, rating, contact_info, is_featured } =
    req.body || {};
  db.prepare(
    `UPDATE local_recommendations SET
     name = COALESCE(?, name), description = COALESCE(?, description), category = COALESCE(?, category),
     location = COALESCE(?, location), distance_from_hotel = COALESCE(?, distance_from_hotel),
     opening_hours = COALESCE(?, opening_hours), rating = COALESCE(?, rating),
     contact_info = COALESCE(?, contact_info), is_featured = COALESCE(?, is_featured),
     updated_at = datetime('now') WHERE id = ?`
  ).run(
    name ?? null,
    description ?? null,
    category ?? null,
    location ?? null,
    distance_from_hotel ?? null,
    opening_hours ?? null,
    typeof rating === 'number' ? rating : null,
    contact_info ?? null,
    typeof is_featured === 'boolean' ? (is_featured ? 1 : 0) : null,
    id
  );
  res.json(db.prepare('SELECT * FROM local_recommendations WHERE id = ?').get(id));
});

app.delete('/api/admin/recommendations/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM local_recommendations WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

app.put('/api/admin/hotel-info', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { hotel_name, tagline, address, phone, email, check_in_time, check_out_time, breakfast_hours, wifi_network, concierge_hours } =
    req.body || {};
  db.prepare(
    `UPDATE hotel_info SET
     hotel_name = COALESCE(?, hotel_name), tagline = COALESCE(?, tagline), address = COALESCE(?, address),
     phone = COALESCE(?, phone), email = COALESCE(?, email), check_in_time = COALESCE(?, check_in_time),
     check_out_time = COALESCE(?, check_out_time), breakfast_hours = COALESCE(?, breakfast_hours),
     wifi_network = COALESCE(?, wifi_network), concierge_hours = COALESCE(?, concierge_hours),
     updated_at = datetime('now') WHERE id = 1`
  ).run(
    hotel_name ?? null,
    tagline ?? null,
    address ?? null,
    phone ?? null,
    email ?? null,
    check_in_time ?? null,
    check_out_time ?? null,
    breakfast_hours ?? null,
    wifi_network ?? null,
    concierge_hours ?? null
  );
  res.json(db.prepare('SELECT * FROM hotel_info WHERE id = 1').get());
});

app.get('/api/admin/staff', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT id, email, full_name, role, staff_department, is_active, created_at
       FROM users WHERE role IN ('admin', 'staff') ORDER BY id ASC`
    )
    .all();
  res.json(rows);
});

app.post('/api/admin/staff', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { full_name, email, password, staff_department, role } = req.body || {};
  if (!full_name || !email || !password || String(password).length < 8) {
    res.status(400).json({ error: 'Name, email, and password (8+ chars) are required.' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (exists) {
    res.status(409).json({ error: 'Email already registered.' });
    return;
  }
  const safeRole = role === 'admin' ? 'admin' : 'staff';
  const insert = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, role, staff_department) VALUES (?, ?, ?, ?, ?)`
    )
    .run(normalizedEmail, hashPassword(String(password)), String(full_name).trim(), safeRole, String(staff_department || 'Concierge Desk'));

  res.status(201).json(
    db
      .prepare('SELECT id, email, full_name, role, staff_department, is_active, created_at FROM users WHERE id = ?')
      .get(insert.lastInsertRowid)
  );
});

app.get('/api/admin/feedback', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT f.*, u.full_name as guest_name, r.room_number
       FROM feedback f
       JOIN guests g ON f.guest_id = g.id
       JOIN users u ON g.user_id = u.id
       LEFT JOIN hotel_rooms r ON g.room_id = r.id
       ORDER BY f.id DESC`
    )
    .all();
  res.json(rows);
});

app.put('/api/admin/feedback/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { staff_response, status } = req.body || {};
  db.prepare(
    `UPDATE feedback SET staff_response = COALESCE(?, staff_response), status = COALESCE(?, status), updated_at = datetime('now') WHERE id = ?`
  ).run(typeof staff_response === 'string' ? staff_response.trim() : null, status === 'Reviewed' ? 'Reviewed' : 'Open', id);
  res.json(db.prepare('SELECT * FROM feedback WHERE id = ?').get(id));
});

// ======================== SERVER STARTUP (VITE / PROD) ========================

async function startServer(): Promise<void> {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aurelia Grand Concierge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
