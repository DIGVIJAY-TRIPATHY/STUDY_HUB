import { useMemo } from 'react';
import { NAVIGATION } from '@/config/navigation';
import { useAppConfig, useCounts } from '@/queries';
import { useAuth } from '@/context/AuthContext';

/** Resolves the current user's navigation, module flags and badge counts. */
export function useNavigation() {
  const { user } = useAuth();
  const config = useAppConfig();
  const counts = useCounts();
  const nav = NAVIGATION[user?.role] ?? NAVIGATION.student;

  return useMemo(() => {
    const withCount = (item) => ({ ...item, count: item.countKey ? (counts.data?.[item.countKey] ?? 0) : 0 });
    const primary = nav.primary.map(withCount);
    const secondaryEnabled = nav.secondary && config.data?.modules?.[nav.secondary.module];
    const secondary = secondaryEnabled ? { ...nav.secondary, items: nav.secondary.items.map(withCount) } : null;
    const all = [...primary, ...(secondary?.items ?? [])];
    const tabs = nav.mobileTabs.map((k) => primary.find((i) => i.key === k)).filter(Boolean);
    const overflow = all.filter((i) => !nav.mobileTabs.includes(i.key));
    return { primary, secondary, tabs, overflow, all, counts: counts.data, config: config.data };
  }, [nav, counts.data, config.data]);
}
