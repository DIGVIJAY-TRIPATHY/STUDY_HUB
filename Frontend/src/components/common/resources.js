import { useToast } from '@/components/ui';
import { resourcesApi } from '@/api/endpoints';
import { openFile } from '@/lib/download';
import { formatBytes } from '@/lib/format';

export const RESOURCE_META = {
  pdf: { icon: 'file', tone: 'brand', label: 'Notes & PDFs' },
  video: { icon: 'video', tone: 'success', label: 'Recordings' },
  link: { icon: 'link', tone: 'neutral', label: 'Links' },
  paper: { icon: 'clipboard', tone: 'warning', label: 'Question papers' },
};

export function resourceDetail(r) {
  if (r.type === 'video') return `Video${r.durationMin ? ` · ${r.durationMin} min` : ''}`;
  if (r.type === 'link') return 'External link';
  return `${r.type === 'paper' ? 'Question paper' : 'PDF'} · ${formatBytes(r.sizeBytes)}`;
}

export function useOpenResource() {
  const toast = useToast();
  return async (r) => {
    try {
      const { url, filename } = await resourcesApi.download(r._id);
      openFile(url, filename);
    } catch (e) {
      toast.error('Couldn’t open resource', e.message);
    }
  };
}
