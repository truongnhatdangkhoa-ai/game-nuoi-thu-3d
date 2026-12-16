// Rig configs from src/models.js, for Node tools (only the still models have one; a model rigged in Meshy has its own skeleton).
import { PET_MODELS } from '../src/models.js';
export const cfg = Object.fromEntries(Object.entries(PET_MODELS).filter(([, v]) => v.rig).map(([k, v]) => [k, v.rig]));
