import { useCallback, type ReactNode } from 'react';
import { useContent, useToast } from '../../state/AppProvider';
import { Notice } from '../../components/ui';

/** Exécute une action d'administration avec retour visuel et rechargement du contenu. */
export function useAdminAction() {
  const toast = useToast();
  const { reload } = useContent();
  return useCallback(async (fn: () => Promise<unknown>, success = 'Enregistré.', refresh = true) => {
    try {
      await fn();
      if (refresh) await reload();
      toast(success, 'success');
      return true;
    } catch (e) {
      toast((e as Error).message, 'error');
      return false;
    }
  }, [reload, toast]);
}

export function AdminSection({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">{title}</h2>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function ReadOnlyNote() {
  return <Notice className="mb-4">Lecture seule pour votre rôle.</Notice>;
}

