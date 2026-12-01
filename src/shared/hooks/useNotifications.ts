import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import { queryKeys } from '@/constants/queryKeys';
import { notificationService } from '@/shared/services/notificationService';
import { useAuthStore } from '@/shared/stores/authStore';
import type { PagedResponse } from '@/shared/types/api.types';
import type { Notification, UnreadCountResponse } from '@/shared/types/notification.types';

type NotificationListCache = InfiniteData<PagedResponse<Notification>, number>;

const updateNotifications = (
  cache: NotificationListCache | undefined,
  update: (notification: Notification) => Notification,
) => cache && {
  ...cache,
  pages: cache.pages.map((page) => ({ ...page, items: page.items.map(update) })),
};

export const useNotifications = () => {
  const user = useAuthStore((state) => state.user);

  return useInfiniteQuery({
    queryKey: queryKeys.notifications.list,
    queryFn: ({ pageParam, signal }) => notificationService.getNotifications(pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
    enabled: Boolean(user),
  });
};

export const useUnreadNotificationCount = () => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: notificationService.getUnreadCount,
    enabled: Boolean(user),
    select: (response) => response.count,
  });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => notificationService.markRead(notificationId),
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.list });
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.unreadCount });

      const previousNotifications = queryClient.getQueryData<NotificationListCache>(queryKeys.notifications.list);
      const previousUnreadCount = queryClient.getQueryData<UnreadCountResponse>(queryKeys.notifications.unreadCount);
      const target = previousNotifications?.pages.flatMap(({ items }) => items).find(({ id }) => id === notificationId);

      if (previousNotifications && target && !target.read) {
        const readAt = new Date().toISOString();
        queryClient.setQueryData<NotificationListCache>(queryKeys.notifications.list, (cache) =>
          updateNotifications(cache, (notification) => notification.id === notificationId
            ? { ...notification, read: true, status: 'READ', readAt }
            : notification),
        );
        if (previousUnreadCount) {
          queryClient.setQueryData<UnreadCountResponse>(queryKeys.notifications.unreadCount, {
            count: Math.max(previousUnreadCount.count - 1, 0),
          });
        }
      }

      return {
        previousNotifications,
        previousUnreadCount,
      };
    },
    onError: (_error, _notificationId, context) => {
      if (context?.previousNotifications) {
        queryClient.setQueryData(queryKeys.notifications.list, context.previousNotifications);
      }

      if (context?.previousUnreadCount) {
        queryClient.setQueryData(queryKeys.notifications.unreadCount, context.previousUnreadCount);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<NotificationListCache>(queryKeys.notifications.list, (cache) =>
        updateNotifications(cache, (notification) => notification.id === updated.id ? updated : notification),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationService.markAllRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.list });
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.unreadCount });

      const previousNotifications = queryClient.getQueryData<NotificationListCache>(queryKeys.notifications.list);
      const previousUnreadCount = queryClient.getQueryData<UnreadCountResponse>(queryKeys.notifications.unreadCount);

      if (previousNotifications) {
        const readAt = new Date().toISOString();
        queryClient.setQueryData<NotificationListCache>(queryKeys.notifications.list, (cache) =>
          updateNotifications(cache, (notification) => notification.read
            ? notification
            : { ...notification, read: true, status: 'READ', readAt }),
        );
      }

      if (previousUnreadCount) {
        queryClient.setQueryData<UnreadCountResponse>(queryKeys.notifications.unreadCount, { count: 0 });
      }

      return {
        previousNotifications,
        previousUnreadCount,
      };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousNotifications) {
        queryClient.setQueryData(queryKeys.notifications.list, context.previousNotifications);
      }

      if (context?.previousUnreadCount) {
        queryClient.setQueryData(queryKeys.notifications.unreadCount, context.previousUnreadCount);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount }),
  });
};
