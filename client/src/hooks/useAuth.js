import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';

const ME_KEY = ['auth', 'me'];

// The logged-in user, or null when logged out. Cached by TanStack Query, so every
// component can call this without triggering extra requests.
export function useCurrentUser() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        const { user } = await api.get('/auth/me');
        return user;
      } catch (err) {
        if (err.status === 401) return null; // not logged in is a normal state, not an error
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => api.post('/auth/login', credentials),
    onSuccess: ({ user }) => queryClient.setQueryData(ME_KEY, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (details) => api.post('/auth/register', details),
    onSuccess: ({ user }) => queryClient.setQueryData(ME_KEY, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => {
      // Forget everything cached for the previous user.
      queryClient.removeQueries();
      queryClient.setQueryData(ME_KEY, null);
    },
  });
}

// "Forgot password": emails a one-time link. The answer is the same whether or not the
// email has an account.
export function useForgotPassword() {
  return useMutation({ mutationFn: (email) => api.post('/auth/forgot-password', { email }) });
}

// Sets a new password from an emailed link (also how invited officers choose theirs).
// The server logs the person in, possibly as a different account than before.
export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/auth/reset-password', body),
    onSuccess: ({ user }) => {
      queryClient.removeQueries();
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}
