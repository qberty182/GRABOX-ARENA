import type { MapSpawn } from '../../types';

/**
 * 16 säkra spawnpunkter: södra torget, gatorna runt kvarteren, norra kajen
 * samt tre byggnadsinteriörer. Alla står på plan mark med minst 3 m fri sikt
 * runt hörnen och undviks av säkra-respawn-logiken när de ligger framför en fiende.
 */
export const spawns: readonly MapSpawn[] = [
  { position: [0, 0, 37], yaw: 0 }, // primär start: rakt mot fontänen och norra kajen
  { position: [-9, 0, 34.5], yaw: 0.22 },
  { position: [9, 0, 34.5], yaw: -0.22 },
  { position: [-10.4, 0, 20.8], yaw: 0.3 },
  { position: [10.4, 0, 20.8], yaw: -0.3 },
  { position: [-27, 0, 38.6], yaw: -0.93 },
  { position: [27, 0, 39.8], yaw: 0.89 },
  { position: [-44, 0, 13], yaw: -1.28 },
  { position: [44, 0, 15], yaw: 1.24 },
  { position: [-44, 0, -10], yaw: -1.79 },
  { position: [44, 0, -10], yaw: 1.79 },
  { position: [-10.6, 0, -14.6], yaw: Math.PI },
  { position: [10.6, 0, -14.6], yaw: Math.PI },
  { position: [-36.6, 0, -23.78], yaw: -1.35 }, // hotellets trapphus/vindfång
  { position: [24.3, 0, -29.2], yaw: -1.3 }, // verkstadens hall
  { position: [31, 0, 33], yaw: 0 }, // lotsutkikens observationsrum
];
