import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import { SettingController } from './setting.controller';

const router = express.Router();

// Admin: notun create (same type + title hole error)
router.post('/upsert', auth(USER_ROLES.ADMIN), SettingController.upsertPolicy);

// Admin: specific data update (id diye)
router.patch('/update/:id', auth(USER_ROLES.ADMIN), SettingController.updatePolicy);

router.get('/get-all', SettingController.getAllPolicies);
router.get('/:type', SettingController.getPolicyByType);

export const SettingRoutes = router;
