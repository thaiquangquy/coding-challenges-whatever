// Owner: C (Dispatch and Service). AC-05.
import { boardOn } from '../core/boards.js';
import { addDays } from '../core/dates.js';
import { kilogramsToGrams } from '../core/units.js';
import { MOTORBIKE, createHubResolver, type HubResolver } from './hubs.js';
import {
  ok,
  reject,
  type Checked,
  type DataSet,
  type IsoDate,
  type ResolvedAddress,
  type Vehicle,
} from '../types.js';

export interface DispatchRequest {
  /** Province before the merger is the old one; dispatch maps it to the hub of the pickup day. */
  origin: ResolvedAddress;
  vehicle: Vehicle;
  chargeable_g: number;
  created_at: IsoDate;
  transit_days: number;
  extra_days: number;
}

export interface Dispatched {
  pickup_date: IsoDate;
  promised_date: IsoDate;
}

/** Per hub, per day grams already taken in this run. Opaque to everyone but dispatch. */
export interface CapacityLedger {
  readonly kind: 'capacity-ledger';
}

interface LedgerState {
  readonly used: Map<string, Map<IsoDate, number>>;
  readonly hub: HubResolver;
}

const ledgerStates = new WeakMap<CapacityLedger, LedgerState>();

export function createLedger(data: DataSet): CapacityLedger {
  const ledger: CapacityLedger = { kind: 'capacity-ledger' };
  ledgerStates.set(ledger, { used: new Map(), hub: createHubResolver(data) });
  return ledger;
}

function stateOf(ledger: CapacityLedger): LedgerState {
  const state = ledgerStates.get(ledger);
  if (!state) throw new Error('dispatch: capacity ledger was not created by createLedger');
  return state;
}

function capacityGrams(hub: string, vehicle: Vehicle, day: IsoDate, data: DataSet): number | undefined {
  const board = boardOn(data.capacityBoards, day);
  if (!board) return undefined;
  const kg = vehicle === MOTORBIKE ? board.motorbike_kg_per_day[hub] : board.truck_kg_per_day[hub];
  return kg === undefined ? undefined : kilogramsToGrams(kg);
}

function requireCapacity(hub: string, vehicle: Vehicle, day: IsoDate, data: DataSet): number {
  const grams = capacityGrams(hub, vehicle, day, data);
  if (grams === undefined) {
    throw new Error(`capacity.json: no ${vehicle} capacity for hub "${hub}" on ${day}`);
  }
  return grams;
}

/** First day from created_at with room at the hub of that day; TOO_HEAVY is the last check. */
export function dispatch(ledger: CapacityLedger, req: DispatchRequest, data: DataSet): Checked<Dispatched> {
  const { used, hub } = stateOf(ledger);
  const { origin, vehicle, chargeable_g, created_at, transit_days, extra_days } = req;

  let day = created_at;
  let dayHub = hub(origin, vehicle, day, created_at);
  let capacity = requireCapacity(dayHub, vehicle, day, data);
  if (chargeable_g > capacity) return reject<Dispatched>('TOO_HEAVY');

  for (;;) {
    let byDay = used.get(dayHub);
    if (!byDay) {
      byDay = new Map<IsoDate, number>();
      used.set(dayHub, byDay);
    }
    const taken = byDay.get(day) ?? 0;
    if (taken + chargeable_g <= capacity) {
      byDay.set(day, taken + chargeable_g);
      return ok({ pickup_date: day, promised_date: addDays(day, transit_days + extra_days) });
    }
    day = addDays(day, 1);
    dayHub = hub(origin, vehicle, day, created_at);
    capacity = requireCapacity(dayHub, vehicle, day, data);
  }
}
