import mongoose from 'mongoose';
import { Issue } from '../models/Issue.js';
import { Department } from '../models/Department.js';
import { CATEGORY_LABELS } from '../constants.js';
import { processPhoto } from '../services/images.js';
import { saveFile, removeFile } from '../services/storage/index.js';
import { notifyReporter, notifyStatusChange } from '../services/notify.js';
import {
  canChangeDepartment,
  commentRequirement,
  departmentMessage,
  departmentNote,
  isDepartmentStaff,
  nextStatuses,
  timelineNote,
} from '../services/workflow.js';
import { AppError } from '../utils/AppError.js';
import { toIssueDTO } from '../utils/serializeIssue.js';
import { updateStatusSchema } from '../validators/issue.schemas.js';
import { assignSchema } from '../validators/admin.schemas.js';
import { findVisibleIssue } from './issue.controller.js';

const fieldError = (status, field, message) => new AppError(status, message, [{ field, message }]);

// Stores the "after" photo of a fix, under a new name each time (photos are cached for 30 days).
async function saveAfterPhoto(issueId, buffer) {
  const photo = await processPhoto(buffer);
  const key = `issues/${issueId}-after-${new mongoose.Types.ObjectId()}`;
  const [full, thumb] = await Promise.all([
    saveFile(`${key}.webp`, photo.full.buffer, 'image/webp'),
    saveFile(`${key}-thumb.webp`, photo.thumb.buffer, 'image/webp'),
  ]);
  return {
    url: full.url,
    path: full.path,
    thumbUrl: thumb.url,
    thumbPath: thumb.path,
    width: photo.full.width,
    height: photo.full.height,
  };
}

const removePhotoFiles = (photo) =>
  photo ? Promise.allSettled([removeFile(photo.path), removeFile(photo.thumbPath)]) : null;

// PATCH /api/issues/:id/status  (multipart: status, comment, and an optional "after" photo)
export async function updateIssueStatus(req, res) {
  const { status: to, comment } = updateStatusSchema.parse(req.body ?? {});
  const issue = await findVisibleIssue(req.params.id, req.user);
  const from = issue.status;

  if (!isDepartmentStaff(issue, req.user)) {
    throw new AppError(403, "Only this report's department or an admin can change its status");
  }
  if (!nextStatuses(issue, req.user).includes(to)) {
    throw new AppError(409, `This report can't go from "${from}" to "${to}"`);
  }
  const requirement = commentRequirement(from, to);
  if (requirement && comment.length < 5) throw fieldError(400, 'comment', requirement);
  if (req.file && to !== 'resolved') {
    throw fieldError(400, 'photo', 'Add a photo only when marking the report as fixed');
  }

  const afterPhoto = req.file ? await saveAfterPhoto(issue._id, req.file.buffer) : null;
  const now = new Date();
  const update = {
    $set: { status: to },
    $push: { statusHistory: { status: to, note: timelineNote(from, to), comment, by: req.user._id, at: now } },
  };
  if (to === 'resolved') {
    update.$set.resolution = { note: comment, photo: afterPhoto, by: req.user._id, at: now };
  } else if (issue.resolution) {
    update.$unset = { resolution: 1 }; // reopened: the earlier fix no longer stands
  }

  // Matches only if nobody changed the status since we read it (two officers, same report).
  const updated = await Issue.findOneAndUpdate({ _id: issue._id, status: from }, update, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('department', 'name code');

  if (!updated) {
    await removePhotoFiles(afterPhoto);
    throw new AppError(409, 'Someone else updated this report a moment ago. Reload the page to see the latest.');
  }
  if (from === 'resolved') await removePhotoFiles(issue.resolution?.photo);

  // The change is saved; a failed notification shouldn't turn it into an error.
  await notifyStatusChange(updated, from, to).catch((err) =>
    console.error('Could not create notifications:', err.message),
  );

  res.json({ issue: toIssueDTO(updated, req.user) });
}

// PATCH /api/issues/:id/department  { departmentId, category?, comment? }  (admins)
// Sends a report waiting for review to a department, or moves an open report to another one.
// The admin may correct its type at the same time (e.g. the AI was right, the citizen wasn't).
export async function assignDepartment(req, res) {
  const { departmentId, category, comment } = assignSchema.parse(req.body ?? {});
  const issue = await findVisibleIssue(req.params.id, req.user);

  if (!canChangeDepartment(issue, req.user)) {
    throw new AppError(409, 'Only open reports can be sent to a department');
  }
  const department = await Department.findById(departmentId);
  if (!department) throw fieldError(400, 'departmentId', 'Choose a department');
  if (!department.isActive) {
    throw fieldError(400, 'departmentId', `${department.name} is switched off. Choose another department.`);
  }
  if (issue.department?._id.equals(department._id)) {
    throw fieldError(400, 'departmentId', `It's already with ${department.name}`);
  }

  const newCategory = category && category !== issue.category ? category : null;
  const update = {
    $set: { department: department._id, status: 'assigned', triageReason: '' },
    $push: {
      statusHistory: {
        status: 'assigned',
        note: departmentNote(issue, department, newCategory),
        comment,
        by: req.user._id,
        at: new Date(),
      },
    },
  };
  if (newCategory) update.$set.category = newCategory;

  // Matches only if nobody changed its status or department since we read it.
  const updated = await Issue.findOneAndUpdate(
    { _id: issue._id, status: issue.status, department: issue.department?._id ?? null },
    update,
    { returnDocument: 'after', runValidators: true },
  ).populate('department', 'name code');
  if (!updated) {
    throw new AppError(409, 'Someone else updated this report a moment ago. Reload the page to see the latest.');
  }

  await notifyReporter(updated, departmentMessage(issue, department)).catch((err) =>
    console.error('Could not create the notification:', err.message),
  );

  res.json({
    issue: toIssueDTO(updated, req.user),
    message: `Sent to ${department.name}${newCategory ? ` as ${CATEGORY_LABELS[newCategory]}` : ''}`,
  });
}
