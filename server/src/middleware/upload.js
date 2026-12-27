import multer from 'multer';
import { MAX_PHOTO_MB } from '../constants.js';
import { AppError } from '../utils/AppError.js';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Reads one photo from a multipart form (field name "photo") into memory as req.file.buffer.
// Nothing touches the disk here: the photo is checked and resized before it is stored.
// The other form fields arrive as strings in req.body.
export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024, files: 1, fields: 20, fieldSize: 10_000 },
  fileFilter: (_req, file, cb) => {
    if (ACCEPTED_TYPES.includes(file.mimetype)) return cb(null, true);
    const message = 'Use a JPG, PNG or WebP photo';
    cb(new AppError(400, message, [{ field: 'photo', message }]));
  },
}).single('photo');
