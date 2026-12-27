// Creates the departments and the first admin account. Safe to run more than once.
//   npm run seed
import { connectDB, connectionHint, disconnectDB } from '../config/db.js';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';

const departments = [
  {
    code: 'ROADS',
    name: 'Roads & Infrastructure',
    categories: ['pothole'],
    email: 'roads@civicconnect.dev',
  },
  {
    code: 'SANITATION',
    name: 'Sanitation & Waste Management',
    categories: ['garbage'],
    email: 'sanitation@civicconnect.dev',
  },
  {
    code: 'ELECTRICAL',
    name: 'Electrical & Street Lighting',
    categories: ['streetlight'],
    email: 'electrical@civicconnect.dev',
  },
  {
    code: 'WATER',
    name: 'Water Supply & Drainage',
    categories: ['water_leak', 'drainage'],
    email: 'water@civicconnect.dev',
  },
];

async function seed() {
  await connectDB();

  for (const dept of departments) {
    await Department.updateOne({ code: dept.code }, { $set: dept }, { upsert: true });
  }
  console.log(`Departments ready: ${departments.map((d) => d.code).join(', ')}`);

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password || password.length < 8) {
    console.warn('Skipping admin: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (8+ chars) in .env');
  } else if (await User.exists({ email })) {
    console.log(`Admin already exists: ${email}`);
  } else {
    await User.create({ name: 'City Admin', email, password, role: 'admin' });
    console.log(`Admin created: ${email}`);
  }
}

try {
  await seed();
} catch (err) {
  console.error('Seed failed:', err.message);
  console.error(connectionHint(err));
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
