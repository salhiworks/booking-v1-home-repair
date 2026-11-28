import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  demoAppointments,
  demoBlockedDates,
  demoHours,
  demoServices,
  demoSettings,
} from '../lib/demoData';
import { addDays } from 'date-fns';
import { businessToday, dateKey } from '../lib/businessTime';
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
  refresh: () => Promise<void>;
  refreshBusy: () => Promise<void>;
}

// Busy times come from get_booked_slots (visitors cannot read appointments).
// On an error we continue with no busy times: the database is the final check.
async function loadBookedSlots(timeZone?: string | null): Promise<BookedSlot[]> {
  const today = businessToday(timeZone);
  const { data, error } = await supabase.rpc('get_booked_slots', {
    p_from: dateKey(today),
    p_to: dateKey(addDays(today, 62)),
  });
  if (error) {
    console.warn('Could not load booked times:', error.message);
    return [];
  }
  return ((data ?? []) as BookedSlot[]).map((row) => ({
    appointment_date: row.appointment_date,
    start_time: row.start_time,
    end_time: row.end_time,
  }));
}

export function usePublicData(): PublicData {
  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<BusinessHours[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [appointments, setAppointments] = useState<BookedSlot[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);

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
          .gte('blocked_date', new Date().toISOString().slice(0, 10)),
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

      setAppointments(await loadBookedSlots(settingsRes.data?.time_zone));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load data';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const refreshBusy = async () => {
    if (!isSupabaseConfigured) return;
    setAppointments(await loadBookedSlots(settings?.time_zone));
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { services, hours, blockedDates, appointments, settings, loading, error, refresh: load, refreshBusy };
}
