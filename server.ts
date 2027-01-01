#!/usr/bin/env python3
"""Usage: python fix_server.py server.ts   (writes server.fixed.ts)"""
import sys, pathlib

src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8").replace("\r\n", "\n")

def swap(start, end, new):
    global src
    a = src.find(start)
    b = src.find(end, a + 1)
    if a < 0 or b < 0:
        sys.exit(f"Marker not found: {start!r} -> {end!r}")
    src = src[:a] + new.lstrip("\n") + "\n" + src[b:]

# 1. Remove the broken duplicate routes at the top
swap("// Helper: string id ya", "app.set('trust proxy', 1);", r'''
// Match a document by its string id or Mongo _id
const byId = (id: string) =>
  /^[a-f\d]{24}$/i.test(id) ? { $or: [{ id }, { _id: id }] } : { id };
const withId = (d: any) => ({ ...d, id: d.id ?? String(d._id) });
const escapeRx = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const publicUser = (u: any) => {
  const { passwordHash, _id, __v, ...safe } = withId(u);
  return safe;
};
''')

# 2. Keep the raw body so the Razorpay webhook signature can be checked
swap("app.use(express.json({ limit: '2mb' }));", "// Global rate limiter", r'''
app.use(express.json({ limit: '2mb', verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
''')
src = src.replace(".update(JSON.stringify(req.body)).digest('hex')",
                  ".update((req as any).rawBody ?? '').digest('hex')")

# 3. Customer registration
swap("app.post('/api/auth/register/customer', strictLimiter", "const dealerRegisterSchema", r'''
app.post('/api/auth/register/customer', strictLimiter, async (req, res) => {
  const parsed = customerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required customer fields accurately.' });
    return;
  }
  try {
    const d = parsed.data;
    const email = d.email.trim().toLowerCase();
    if (await users.exists({ email })) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const code = d.referralCode?.trim().toUpperCase();
    const referrer: any = code ? await users.findOne({ referralCode: code }).lean() : null;
    const created: any = (await users.create({
      uid: `local-${crypto.randomUUID()}`,
      email,
      passwordHash: await hashPassword(d.password),
      role: 'customer',
      status: 'active',
      fullName: sanitizeCsvOrText(d.fullName, 100),
      phone: sanitizeCsvOrText(d.phone, 30),
      location: sanitizeCsvOrText(d.location, 120),
      language: d.language || 'en',
      currency: 'INR',
      referralCode: generateReferralCode(d.fullName),
      referredBy: referrer?.referralCode ?? null,
      emailVerified: false,
    })).toObject();
    if (referrer) {
      await referrals.create({
        referrerUserId: referrer._id,
        referredUserId: created._id,
        codeUsed: referrer.referralCode,
        rewardAmountInr: 2500,
        status: 'pending',
      });
    }
    setSessionCookie(res, created.uid, created.role);
    res.status(201).json({ user: publicUser(created), welcomeMessage: `Welcome, ${created.fullName}!` });
  } catch (err) {
    console.error('Customer registration error:', err);
    res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});
''')

# 4. Login
swap("app.post('/api/auth/login', strictLimiter", "app.post('/api/auth/firebase'", r'''
app.post('/api/auth/login', strictLimiter, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  try {
    const u: any = await users.findOne({ email: String(email).trim().toLowerCase() }).lean();
    if (!u?.passwordHash || !(await verifyPassword(String(password), u.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (u.status === 'suspended') {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }
    const dealer: any = u.role === 'dealer' ? await dealers.findOne({ userId: u._id }).lean() : null;
    setSessionCookie(res, u.uid, u.role);
    res.json({
      user: {
        ...publicUser(u),
        dealerId: dealer ? withId(dealer).id : null,
        dealerVerificationStatus: dealer?.verificationStatus ?? null,
      },
      welcomeMessage: `Welcome back, ${u.fullName}!`,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in. Please try again.' });
  }
});
''')

# 5. Demo login (includes an admin account) must not work in production
src = src.replace("  const map: Record<string, string> = {\n    customer: 'demo-customer-1',",
"""  if (process.env['NODE_ENV'] === 'production') {
    res.status(404).json({ error: 'Not found.' });
    return;
  }
  const map: Record<string, string> = {
    customer: 'demo-customer-1',""")

# 6. Vehicles
swap("app.get('/api/vehicles/filters'", "// ---------------- DEALERS (PUBLIC)", r'''
app.get('/api/vehicles/filters', async (_req, res) => {
  try {
    const [manufacturers, bodyTypes, fuelTypes, transmissions, cities, approved] = await Promise.all([
      vehicles.distinct('manufacturer'),
      vehicles.distinct('bodyType'),
      vehicles.distinct('fuelType'),
      vehicles.distinct('transmission'),
      vehicles.distinct('city'),
      dealers.find({ verificationStatus: 'approved' }, 'id companyName verificationStatus').lean(),
    ]);
    res.json({ manufacturers, bodyTypes, fuelTypes, transmissions, cities, dealers: approved.map(withId) });
  } catch (err) {
    console.error('Filters error:', err);
    res.status(500).json({ error: 'Failed to load marketplace filters.' });
  }
});

app.get('/api/vehicles', async (req, res) => {
  try {
    const p = (k: string) => String(req.query[k] || '').trim();
    const filter: Record<string, any> = {};
    const and: any[] = [];
    for (const k of ['manufacturer', 'fuelType', 'transmission', 'bodyType', 'city', 'dealerId']) {
      if (p(k)) filter[k] = p(k);
    }
    if (p('condition') === 'new' || p('condition') === 'used') filter.condition = p('condition');
    if (Number(p('seats'))) filter.seatingCapacity = Number(p('seats'));
    if (Number(p('year'))) filter.mfgYear = Number(p('year'));
    if (Number(p('minPrice'))) and.push({ exShowroomPriceInr: { $gte: Number(p('minPrice')) } });
    if (Number(p('maxPrice'))) and.push({ exShowroomPriceInr: { $lte: Number(p('maxPrice')) } });
    if (p('availableOnly') === 'true') filter.stockStatus = 'available';
    if (p('featured') === 'true') and.push({ $or: [{ isFeatured: true }, { isSponsored: true }] });
    if (p('q')) {
      const rx = escapeRx(p('q'));
      and.push({ $or: ['manufacturer', 'model', 'variant', 'city', 'bodyType'].map((f) => ({ [f]: rx })) });
    }
    if (and.length) filter.$and = and;

    const sorts: Record<string, Record<string, 1 | -1>> = {
      price_asc: { exShowroomPriceInr: 1 },
      price_desc: { exShowroomPriceInr: -1 },
      newest: { createdAt: -1 },
      popular: { viewsCount: -1 },
    };
    const limit = Math.min(Math.max(Number(p('limit')) || 50, 1), 100);
    const offset = Math.max(Number(p('offset')) || 0, 0);
    const rows: any[] = await vehicles.find(filter)
      .sort(sorts[p('sort')] ?? { isSponsored: -1, isFeatured: -1, viewsCount: -1 })
      .skip(offset).limit(limit).lean();

    const dealerRows = (await dealers.find().lean()).map(withId);
    const dealerMap = new Map(dealerRows.map((d: any) => [String(d.id), d]));
    const lat = p('lat') ? Number(p('lat')) : NaN;
    const lng = p('lng') ? Number(p('lng')) : NaN;
    const list = rows.map((v) => {
      const d: any = dealerMap.get(String(v.dealerId));
      return {
        ...withId(v),
        dealer: d && {
          id: d.id, companyName: d.companyName, city: d.city, state: d.state, lat: d.lat, lng: d.lng,
          verificationStatus: d.verificationStatus, rating: d.rating, isDemo: d.isDemo,
        },
        distanceKm: d && !Number.isNaN(lat + lng)
          ? Number(haversineKm(lat, lng, d.lat, d.lng).toFixed(1)) : null,
      };
    });
    if (p('sort') === 'distance') list.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    res.json({ vehicles: list, total: list.length });
  } catch (err) {
    console.error('Vehicles search error:', err);
    res.status(500).json({ error: 'Unable to load vehicle listings.' });
  }
});

app.get('/api/vehicles/:id', async (req, res) => {
  try {
    const v: any = await vehicles.findOneAndUpdate(
      byId(req.params.id), { $inc: { viewsCount: 1 } }, { new: true }).lean();
    if (!v) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    const d: any = await dealers.findOne(byId(String(v.dealerId))).lean();
    const others: any[] = await vehicles.find({ manufacturer: v.manufacturer, model: v.model }).lean();
    const ds = (await dealers.find().lean()).map(withId);
    const dealerStock = others.map((o) => {
      const od: any = ds.find((x: any) => String(x.id) === String(o.dealerId));
      return { ...withId(o), dealerName: od?.companyName, city: od?.city, verificationStatus: od?.verificationStatus };
    });
    const { gstin, bankName, bankAccountLast4, bankIfsc, businessEmail, verificationNotes, ...safe } = d ? withId(d) : ({} as any);
    res.json({ vehicle: withId(v), dealer: safe, dealerStock });
  } catch (err) {
    console.error('Vehicle detail error:', err);
    res.status(500).json({ error: 'Unable to load vehicle details.' });
  }
});
''')

# 7. Public dealers
swap("app.get('/api/dealers', async", "app.post('/api/dealers/:id/reviews'", r'''
const publicDealer = (d: any) => {
  const { gstin, bankName, bankAccountLast4, bankIfsc, businessEmail, verificationNotes, userId, ...safe } = withId(d);
  return safe;
};

app.get('/api/dealers', async (req, res) => {
  try {
    const filter: Record<string, any> = {};
    if (req.query.city) filter.city = String(req.query.city);
    if (req.query.verifiedOnly === 'true') filter.verificationStatus = 'approved';
    if (req.query.q) {
      const rx = escapeRx(String(req.query.q));
      filter.$or = [{ companyName: rx }, { city: rx }, { state: rx }];
    }
    const rows = await dealers.find(filter).sort({ isFeaturedDealer: -1, rating: -1 }).lean();
    res.json({ dealers: rows.map(publicDealer) });
  } catch (err) {
    console.error('Dealers list error:', err);
    res.status(500).json({ error: 'Failed to load dealerships.' });
  }
});

app.get('/api/dealers/:id', async (req, res) => {
  try {
    const d: any = await dealers.findOne(byId(req.params.id)).lean();
    if (!d) {
      res.status(404).json({ error: 'Dealership not found.' });
      return;
    }
    const stock = await vehicles.find({ dealerId: withId(d).id }).sort({ updatedAt: -1 }).lean();
    res.json({ dealer: publicDealer(d), vehicles: stock.map(withId), reviews: [] });
  } catch (err) {
    console.error('Dealer detail error:', err);
    res.status(500).json({ error: 'Failed to load dealership details.' });
  }
});
''')

pathlib.Path("server.fixed.ts").write_text(src, encoding="utf-8")
print("Wrote server.fixed.ts")
