// Adds an officer to a department and emails them a link to choose their password.
// Admins can do the same on the website (Dashboard, then Departments and officers); this
// command is handy before any admin exists, or from a deploy script.
//
//   npm run officer:create -- --name "Ravi Kumar" --email ravi@example.com --department ROADS
//
// Without SMTP_URL in .env the email is printed here, so you can open the link yourself.
// Running it again for the same officer sends a fresh link.
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { connectDB, connectionHint, disconnectDB } from '../config/db.js';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { sendOfficerInvite } from '../services/passwordReset.js';

const USAGE = 'Usage: npm run officer:create -- --name "Ravi Kumar" --email ravi@example.com --department ROADS';

async function createOfficer() {
  const { values } = parseArgs({
    options: { name: { type: 'string' }, email: { type: 'string' }, department: { type: 'string' } },
  });
  const name = values.name?.trim();
  const email = values.email?.trim().toLowerCase();
  const code = values.department?.trim().toUpperCase();
  if (!name || !email || !code) throw new Error(USAGE);

  await connectDB();

  const department = await Department.findOne({ code });
  if (!department) {
    const codes = (await Department.find().sort('code')).map((d) => d.code).join(', ');
    throw new Error(`No department "${code}". Choose one of: ${codes || 'none yet (run npm run seed)'}`);
  }

  let user = await User.findOne({ email });
  if (user && user.role !== 'officer') {
    throw new Error(`${email} already has a ${user.role} account. Use a different email.`);
  }
  if (!user) {
    // A long random password nobody knows: the officer sets their own through the link.
    user = await User.create({
      name,
      email,
      password: crypto.randomBytes(32).toString('base64url'),
      role: 'officer',
      department: department._id,
    });
    console.log(`Officer created: ${name} <${email}>, ${department.name}`);
  } else {
    console.log(`${email} is already an officer. Sending a new link.`);
  }

  await sendOfficerInvite(user, department.name);
  console.log('Invite sent. The link lets them choose a password and log in.');
}

try {
  await createOfficer();
} catch (err) {
  console.error(err.message);
  if (err.name?.startsWith('Mongo')) console.error(connectionHint(err));
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
