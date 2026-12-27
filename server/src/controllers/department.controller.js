// Admins manage departments: their name, email, and which types of problem they handle.
// Departments are switched off rather than deleted, so old reports keep their department.
import mongoose from 'mongoose';
import { Department } from '../models/Department.js';
import { Issue } from '../models/Issue.js';
import { User } from '../models/User.js';
import { CATEGORY_LABELS, OPEN_STATUSES } from '../constants.js';
import { AppError } from '../utils/AppError.js';
import { createDepartmentSchema, updateDepartmentSchema } from '../validators/admin.schemas.js';

const fieldError = (status, field, message) => new AppError(status, message, [{ field, message }]);

const toDepartmentDTO = (d, counts = {}) => ({
  id: String(d._id),
  name: d.name,
  code: d.code,
  email: d.email ?? '',
  categories: d.categories,
  isActive: d.isActive,
  officerCount: counts.officers ?? 0,
  openCount: counts.open ?? 0,
});

// New reports are routed by type (Department.findOne({ categories })), so each type may
// belong to only one department that is switched on.
async function assertCategoriesFree({ categories, isActive, exceptId }) {
  if (!isActive || categories.length === 0) return;
  const clash = await Department.findOne({ _id: { $ne: exceptId }, isActive: true, categories: { $in: categories } });
  if (clash) {
    const taken = categories.find((c) => clash.categories.includes(c));
    throw fieldError(409, 'categories', `${CATEGORY_LABELS[taken]} is already handled by ${clash.name}. Remove it there first.`);
  }
}

// How many officers and open reports each department has
async function countsByDepartment() {
  const [officers, open] = await Promise.all([
    User.aggregate([
      { $match: { role: 'officer', deactivatedAt: null } },
      { $group: { _id: '$department', n: { $sum: 1 } } },
    ]),
    Issue.aggregate([
      { $match: { status: { $in: OPEN_STATUSES }, department: { $ne: null } } },
      { $group: { _id: '$department', n: { $sum: 1 } } },
    ]),
  ]);
  const counts = new Map();
  for (const { _id, n } of officers) counts.set(String(_id), { officers: n });
  for (const { _id, n } of open) counts.set(String(_id), { ...counts.get(String(_id)), open: n });
  return counts;
}

async function findDepartment(id) {
  const department = mongoose.isObjectIdOrHexString(id) ? await Department.findById(id) : null;
  if (!department) throw new AppError(404, 'Department not found');
  return department;
}

// GET /api/departments
export async function listDepartments(_req, res) {
  const [departments, counts] = await Promise.all([Department.find().sort('name'), countsByDepartment()]);
  res.json({ departments: departments.map((d) => toDepartmentDTO(d, counts.get(String(d._id)))) });
}

// POST /api/departments
export async function createDepartment(req, res) {
  const data = createDepartmentSchema.parse(req.body ?? {});
  if (await Department.exists({ code: data.code })) {
    throw fieldError(409, 'code', `The code ${data.code} is already used`);
  }
  if (await Department.exists({ name: data.name })) {
    throw fieldError(409, 'name', 'A department with this name already exists');
  }
  await assertCategoriesFree({ categories: data.categories, isActive: true });

  const department = await Department.create(data);
  res.status(201).json({ department: toDepartmentDTO(department) });
}

// PATCH /api/departments/:id  { name?, email?, categories?, isActive? }
export async function updateDepartment(req, res) {
  const changes = updateDepartmentSchema.parse(req.body ?? {});
  const department = await findDepartment(req.params.id);

  if (changes.name && changes.name !== department.name && (await Department.exists({ name: changes.name }))) {
    throw fieldError(409, 'name', 'A department with this name already exists');
  }
  // Checked against what the department will look like after the change, so switching a
  // department back on can't give a type two departments either.
  await assertCategoriesFree({
    categories: changes.categories ?? department.categories,
    isActive: changes.isActive ?? department.isActive,
    exceptId: department._id,
  });

  if (changes.email === '') {
    department.email = undefined;
    delete changes.email;
  }
  department.set(changes);
  await department.save();

  const counts = (await countsByDepartment()).get(String(department._id));
  res.json({ department: toDepartmentDTO(department, counts) });
}
