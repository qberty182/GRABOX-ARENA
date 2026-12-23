import type { WeaponId } from '../data/weapons';

/**
 * Kontrakt mellan renderingslagret och vapenvyn. Ren data, inga Three.js-typer.
 * Renderaren äger kameran och rörelsefeedbacken; viewmodel äger bara sin scen.
 */

/** Existerande rörelsepose från kamerans bob/sway/landning. */
export interface ViewModelPose {
  /** Walk-cycle-fas i radianer. */
  bobPhase: number;
  /** 0..1.4 gångbob-intensitet. */
  bobAmount: number;
  /** Tittfördröjning (vänster/höger, ned/upp), redan klämd. */
  swayX: number;
  swayY: number;
  /** Hopp-/landningskick; positivt sänker vapnet. */
  kick: number;
}

/** Allt viewmodel behöver för att posa vapen, siktning, omladdning och mynning. */
export interface ViewModelInput extends ViewModelPose {
  weaponId: WeaponId;
  /** 0..1 mjuk ADS-övergång. */
  ads: number;
  /** 0..1 sprint-sänkning (snabbt ned, mjukt upp). */
  sprint: number;
  /** -1 = ingen omladdning, annars 0..1 progress. */
  reload: number;
  /** 0..1 crouch-övergång. */
  crouch: number;
  /** 0..1 avklingande rekylkick efter skott. */
  fireKick: number;
  /** 0..1 mynningsblixt; 1 direkt vid skott, snabbt avklingande. */
  muzzleFlash: number;
}
