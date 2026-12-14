// Rig configs from src/models.js, for Node tools.
import { PET_MODELS } from '../src/models.js';
export const cfg = Object.fromEntries(Object.entries(PET_MODELS).map(([k, v]) => [k, v.rig]));
import { PLAYER_MODEL } from '../src/models.js';
cfg.girl = PLAYER_MODEL.rig;
