import { useEffect, useState } from 'react';
import { isMissingTableError, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  demoAppointments,
  demoBlockedDates,
  demoHours,
  demoServices,
  demoSettings,
} from '../lib/demoData';
import { addDays } from 'date-fns';
import { businessToday, dateKey, resolveTimeZone } from '../lib/businessTime';
import type {
  BlockedDate,
  BookedSlot,
  BusinessHours,
  BusinessSettings,
  Service,
} from '../types/database';

interface PublicData {
  services: Service[];
  hours: BusinessHours[];
  blockedDates: BlockedDate[];
  appointments: BookedSlot[];
  settings: BusinessSettings | null;
  loading: boolean;
  error: string | null;
  // The tables don't exist: a fresh database without the setup SQL.
  missingTables: boolean;
  // get_booked_slots: "missing" = older SQL without the function.
  busyState: BusyState;
  refresh: () => Promise<void>;
  refreshBusy: () => Promise<void>;
}

type BusyState = 'ok' | 'missing' | 'failed';

// Busy times come from get_booked_slots (visitors cannot read appointments).
// An error never means "all times free": the booking flow shows a message instead.
async function loadBookedSlots(timeZone: string): Promise<{ rows: BookedSlot[]; state: BusyState }> {
  const today = businessToday(timeZone);
  try {
    const { data, error } = await supabase.rpc('get_booked_slots', {
      p_from: dateKey(today),
      p_to: dateKey(addDays(today, 62)),
    });
    if (error) {
      return { rows: [], state: error.code === 'PGRST202' || error.code === '42883' ? 'missing' : 'failed' };
    }
    const rows = ((data ?? []) as BookedSlot[]).map((row) => ({
      appointment_date: row.appointment_date,
      start_time: row.start_time,
      end_time: row.end_time,
    }));
    return { rows, state: 'ok' };
  } catch {
    return { rows: [], state: 'failed' };
  }
}

export function usePublicData(): PublicData {
  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<BusinessHours[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [appointments, setAppointments] = useState<BookedSlot[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missingTables, setMissingTables] = useState(false);
  const [busyState, setBusyState] = useState<BusyState>('ok');

  const applyBusy = async (timeZone: string | null) => {
    // No valid zone: booking shows a setup message, so busy times are not needed.
    if (!timeZone) {
      setAppointments([]);
      setBusyState('ok');
      return;
    }
    const { rows, state } = await loadBookedSlots(timeZone);
    setAppointments(rows);
    setBusyState(state);
  };

  const load = async () => {
    setError(null);
    setMissingTables(false);

    // Demo mode: skip every Supabase call and return safe fallback data.
    // The real Supabase logic below is left intact for when env is set.
    if (!isSupabaseConfigured) {
      setServices(demoServices);
      setHours(demoHours);
      setBlockedDates(demoBlockedDates);
      setAppointments(demoAppointments);
      setSettings(demoSettings);
      setLoading(false);
      return;
    }

    try {
      const [svcRes, hoursRes, blockedRes, settingsRes] = await Promise.all([
        supabase
          .from('services')
          .select('*')
          .eq('is_active', true)
          .order('price', { ascending: true }),
        supabase.from('business_hours').select('*').order('weekday'),
        supabase
          .from('blocked_dates')
          .select('*')
          // From yesterday on the device clock: the business day may still be yesterday.
          .gte('blocked_date', dateKey(addDays(new Date(), -1))),
        supabase.from('business_settings').select('*').limit(1).maybeSingle(),
      ]);

      if (svcRes.error) throw svcRes.error;
      if (hoursRes.error) throw hoursRes.error;
      if (blockedRes.error) throw blockedRes.error;
      if (settingsRes.error) throw settingsRes.error;

      setServices(svcRes.data ?? []);
      setHours(hoursRes.data ?? []);
      setBlockedDates(blockedRes.data ?? []);
      setSettings(settingsRes.data ?? null);

      await applyBusy(resolveTimeZone(settingsRes.data));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load data';
      setError(msg);
      setMissingTables(isMissingTableError(e));
    } finally {
      setLoading(false);
    }
  };

  const refreshBusy = async () => {
    if (!isSupabaseConfigured) return;
    await applyBusy(resolveTimeZone(settings));
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { services, hours, blockedDates, appointments, settings, loading, error, missingTables, busyState, refresh: load, refreshBusy };
}
