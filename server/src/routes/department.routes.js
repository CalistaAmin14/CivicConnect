import { Router } from 'express';
import { createDepartment, listDepartments, updateDepartment } from '../controllers/department.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', listDepartments);
router.post('/', createDepartment);
router.patch('/:id', updateDepartment);

export default router;
