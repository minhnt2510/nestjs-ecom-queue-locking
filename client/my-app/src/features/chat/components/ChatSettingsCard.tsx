import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import {
  chatControllerUpdateSettings,
  type ChatControllerFindAll200Item
} from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { tr } from '@/lib/i18n';

export function SettingsCard({ conversation }: { conversation: ChatControllerFindAll200Item }) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(conversation.seller.autoReplyEnabled ?? false);
  const [message, setMessage] = useState(conversation.seller.autoReplyMessage ?? '');

  useEffect(() => {
    setEnabled(conversation.seller.autoReplyEnabled ?? false);
    setMessage(conversation.seller.autoReplyMessage ?? '');
  }, [conversation.id, conversation.seller.autoReplyEnabled, conversation.seller.autoReplyMessage]);

  const settingsMutation = useMutation({
    mutationFn: (body: { autoReplyEnabled?: boolean; autoReplyMessage?: string }) =>
      chatControllerUpdateSettings(body),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0] ?? '').startsWith('/chat') });
      toast.success(vars.autoReplyEnabled ? tr('chat.da_bat_tu_dong_tra_loi') : tr('chat.da_tat_tu_dong_tra_loi'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    settingsMutation.mutate({ autoReplyEnabled: next });
  };

  const saveMessage = (e: FormEvent) => {
    e.preventDefault();
    settingsMutation.mutate({ autoReplyMessage: message });
  };

  return (
    <div className="rounded-lg border border-line bg-paper-emit/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{tr('chat.tu_dong_tra_loi')}</p>
          <p className="text-xs text-ink-soft">
            {tr('chat.gui_tin_nhan_tra_loi_ngay')}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={toggle}
          className={clsx(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            enabled ? 'bg-accent' : 'bg-line-strong',
          )}
        >
          <span
            className={clsx(
              'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
              enabled ? 'left-[22px]' : 'left-0.5',
            )}
          />
        </button>
      </div>
      {enabled && (
        <form onSubmit={saveMessage} className="mt-3 flex flex-col gap-2">
          <textarea
            className="input min-h-16 resize-y"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={tr('chat.vd_cam_on_ban_da_lien')}
            maxLength={500}
          />
          <Button
            type="submit"
            variant="soft"
            className="self-end"
            loading={settingsMutation.isPending}
          >
            {tr('chat.luu_noi_dung')}
          </Button>
        </form>
      )}
    </div>
  );
}
