import "server-only";
import type { Device } from "@/lib/sample-data";

export type DeviceChange = { id: string; on?: boolean; value?: number };

/** Its message is shown to people, after the device's name. */
export class ConnectorError extends Error {
  name = "ConnectorError";
}

/** Checked by name: startup and request code are bundled apart, so `instanceof` can fail between them. */
export const failureReason = (error: unknown) => (error instanceof Error && error.name === "ConnectorError" ? error.message : "failed");

/**
 * One connector per hub or app. `apply` talks to the real thing and resolves
 * with the device as it now is; it throws if the device didn't respond, and the
 * panel then keeps showing the old state.
 *
 * Home Assistant is in home-assistant.ts. To add another hub, implement this
 * interface and register it in commands.ts for the devices it owns.
 */
export interface Connector {
  id: string;
  apply(device: Device, change: DeviceChange): Promise<Device>;
}

export const demo: Connector = {
  id: "demo",
  async apply(device, change) {
    const on = change.on ?? (change.value !== undefined ? true : device.on);
    const detail =
      device.type === "lock" ? (on ? "Locked" : "Unlocked")
      : device.type === "garage" ? (on ? "Open" : "Closed")
      : device.type === "tv" ? (on ? "Playing" : "Standby")
      : device.type === "camera" ? (on ? "Live" : "Off")
      : device.id === "coffee" ? (on ? "Brewing" : "Ready")
      : device.detail;
    return { ...device, on, value: change.value ?? device.value, ...(detail ? { detail } : {}) };
  },
};
