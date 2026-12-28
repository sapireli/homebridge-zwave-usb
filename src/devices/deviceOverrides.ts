import { IZWaveNode } from '../zwave/interfaces';

/**
 * Some devices cannot be classified from their Command Classes alone, either because they
 * implement a generic CC for a specialized purpose or because they report status information
 * that does not match reality. Overrides are keyed on the Manufacturer Specific fingerprint so
 * the exception stays confined to the exact hardware it was verified against.
 */
export interface DeviceOverride {
  /** Manufacturer Specific manufacturer ID. */
  readonly manufacturerId: number;
  /** Manufacturer Specific product type. */
  readonly productType: number;
  /** Manufacturer Specific product ID. */
  readonly productId: number;
  /** Names the device in the log when an override changes what it publishes. */
  readonly label: string;
  /**
   * The device drives a window covering through Multilevel Switch CC because it does not
   * implement Window Covering CC.
   */
  readonly multilevelSwitchDrivesCovering?: true;
  /**
   * How long a position request waits for a quieter one to replace it before anything is
   * transmitted. Dragging a HomeKit slider produces a burst of writes a few hundred milliseconds
   * apart; without this every one of them becomes a separate command. Left unset, requests are
   * transmitted as they arrive.
   */
  readonly coalescePositionCommandsMs?: number;
  /**
   * The same wait for a position short of fully open or fully closed, when it should be longer.
   * Only a slider asks for those, and it may pause between samples for longer than a tap on the
   * tile should have to wait.
   */
  readonly coalescePartialPositionCommandsMs?: number;
  /**
   * The least time between the end of one position write and the start of the next. The device
   * mishandles a command that arrives right behind another (ignoring it, stopping short or
   * pausing), so a later request is held for the rest of this time and the newest one wins. A
   * stop is never held.
   */
  readonly minPositionCommandGapMs?: number;
  /**
   * The device abandons its movement when it is given a new position before it has arrived, and
   * can then refuse to move again. A move requested while it travels is held until it stops, and
   * the newest one wins. A stop is never held.
   */
  readonly holdPositionCommandsWhileMoving?: true;
  /**
   * The device can give up shortly after it starts moving and then refuse to go on in the same
   * direction until it has been back to the end it started from. A move that ends short of its
   * target within this many percent of that end is returned there and sent again, once.
   */
  readonly stallRecoveryRangePercent?: number;
}

export const DEVICE_OVERRIDES: readonly DeviceOverride[] = [
  {
    manufacturerId: 0x026e,
    productType: 0x5253,
    productId: 0x5a31,
    label: 'Springs Window Fashions RSZ1 (Somfy Motorized Shade)',
    multilevelSwitchDrivesCovering: true,
    /**
     * Slider samples have been seen from 250 ms to 1.7 s apart, so a partial position
     * waits two seconds for the drag to finish. Fully open and fully closed wait only 600 ms,
     * because tapping the tile asks for those too.
     */
    coalescePositionCommandsMs: 600,
    coalescePartialPositionCommandsMs: 2000,
    minPositionCommandGapMs: 1500,
    holdPositionCommandsWhileMoving: true,
    /** The stalls seen near an end were 10 to 13 percent from it. */
    stallRecoveryRangePercent: 20,
  },
];

export function findDeviceOverride(node: IZWaveNode): DeviceOverride | undefined {
  const { manufacturerId, productType, productId } = node;
  if (manufacturerId === undefined || productType === undefined || productId === undefined) {
    return undefined;
  }

  return DEVICE_OVERRIDES.find(
    (override) =>
      override.manufacturerId === manufacturerId &&
      override.productType === productType &&
      override.productId === productId,
  );
}

/**
 * Decides whether a device's Multilevel Switch CC controls a covering instead of a light.
 *
 * Only a verified fingerprint qualifies. Reclassifying an accessory replaces its HomeKit service,
 * which breaks the automations built on the old one, so a guess drawn from the Specific Device
 * Class is not worth the damage it would do to the devices it got wrong.
 */
export function multilevelSwitchDrivesCovering(node: IZWaveNode): boolean {
  return Boolean(findDeviceOverride(node)?.multilevelSwitchDrivesCovering);
}
