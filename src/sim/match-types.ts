import type { BotProfile } from '../data/match';
import type { BotController } from './bot';

/** En bot plus dess Deathmatch-statistik. */
export interface BotRecord {
  bot: BotController;
  profile: BotProfile;
  kills: number;
  deaths: number;
}
