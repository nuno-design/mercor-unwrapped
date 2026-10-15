import modelUrl from '../../assets/models/mercor-piggy-bank.glb?url';
import { createIllustrationScene } from './illustrationScene';

export function createPiggyBankScene(mount, options) {
  return createIllustrationScene(mount, { ...options, modelUrl, target: [0.057735, 1.1, -0.057735] });
}
