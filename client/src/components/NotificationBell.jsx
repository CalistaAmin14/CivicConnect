import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell } from 'lucide-react';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../hooks/useNotifications.js';
import { timeAgo } from '../lib/format.js';

// The bell in the header: how many updates are unread, and a panel listing the latest ones.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data } = useNotifications(true);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const navigate = useNavigate();
  const wrapper = useRef(null);
  const button = useRef(null);
  const panelId = useId();

  const unread = data?.unreadCount ?? 0;
  const notifications = data?.notifications ?? [];

  // Close on Escape (back to the bell) or on a click anywhere else.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e) => {
      if (!wrapper.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const openNotification = (n) => {
    if (!n.read) markRead.mutate(n.id);
    setOpen(false);
    navigate(`/issues/${n.issueId}`);
  };

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex size-9 items-center justify-center rounded-md hover:bg-ink/5"
      >
        <Bell className="size-5" aria-hidden="true" />
        <span className="sr-only">Notifications{unread > 0 ? `, ${unread} unread` : ''}</span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-alert px-1 text-xs font-bold leading-none text-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <section
          id={panelId}
          aria-labelledby={`${panelId}-title`}
          className="fixed inset-x-4 top-16 z-[1100] overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-ink/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3">
            <h2 id={`${panelId}-title`} className="font-bold">
              Notifications
            </h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="text-sm font-semibold text-sign underline-offset-2 hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-ink-muted">
              Nothing yet. When one of your reports changes, you&apos;ll see it here.
            </p>
          ) : (
            <ul className="max-h-[min(28rem,70dvh)] divide-y divide-ink/10 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-concrete"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-sign'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block ${n.read ? '' : 'font-bold'}`}>
                        {n.message}
                        {!n.read && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="block truncate text-sm text-ink-muted">{n.issueTitle}</span>
                      <span className="block text-sm text-ink-muted">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
