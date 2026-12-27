import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';

const KEY = ['notifications'];

// The latest 20 notifications and the unread count. Checked every minute, and whenever the
// person comes back to the tab.
export function useNotifications(enabled) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get('/notifications'),
    enabled,
    refetchInterval: 60 * 1000,
  });
}

// Shows them as read straight away, then tells the server and refreshes the list.
// id: one notification, or null for all of them (including any beyond the 20 shown).
function useMarkAsRead(request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onMutate: async (id = null) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      queryClient.setQueryData(KEY, (data) => {
        if (!data) return data;
        const matches = (n) => !n.read && (id === null || n.id === id);
        const newlyRead = data.notifications.filter(matches).length;
        return {
          notifications: data.notifications.map((n) => (matches(n) ? { ...n, read: true } : n)),
          unreadCount: id === null ? 0 : Math.max(0, data.unreadCount - newlyRead),
        };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export const useMarkNotificationRead = () => useMarkAsRead((id) => api.post(`/notifications/${id}/read`));

export const useMarkAllNotificationsRead = () => useMarkAsRead(() => api.post('/notifications/read-all'));
