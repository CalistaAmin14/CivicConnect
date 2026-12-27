import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';

export const issueKeys = {
  all: ['issues'],
  mine: (page) => ['issues', 'mine', page],
  detail: (id) => ['issues', 'detail', id],
  map: (params) => ['issues', 'map', params],
};

// The logged-in citizen's reports, 12 per page
export function useMyIssues(page) {
  return useQuery({
    queryKey: issueKeys.mine(page),
    queryFn: () => api.get(`/issues/mine?page=${page}`),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  });
}

export function useIssue(id) {
  return useQuery({
    queryKey: issueKeys.detail(id),
    queryFn: async () => (await api.get(`/issues/${id}`)).issue,
    retry: (count, error) => error.status !== 404 && count < 2,
  });
}

// Reports inside the visible map area. bbox = "minLng,minLat,maxLng,maxLat"
export function useMapIssues({ bbox, status, category }) {
  const params = new URLSearchParams({ bbox: bbox ?? '', status });
  if (category) params.set('category', category);
  return useQuery({
    queryKey: issueKeys.map({ bbox, status, category }),
    queryFn: () => api.get(`/issues?${params}`),
    enabled: Boolean(bbox),
    placeholderData: keepPreviousData, // markers stay put while the map pans
    staleTime: 30 * 1000,
  });
}

export function useCreateIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData) => api.post('/issues', formData),
    onSuccess: ({ issue }) => {
      queryClient.setQueryData(issueKeys.detail(issue.id), issue);
      queryClient.invalidateQueries({ queryKey: ['issues', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['issues', 'map'] });
    },
  });
}

// Street address for a point. Rounded to ~11 m so small pin moves reuse the cached answer.
export function useAddress(point) {
  const lat = point?.lat.toFixed(4);
  const lng = point?.lng.toFixed(4);
  return useQuery({
    queryKey: ['geo', lat, lng],
    queryFn: async () => (await api.get(`/geo/reverse?lat=${lat}&lng=${lng}`)).address,
    enabled: Boolean(point),
    staleTime: Infinity,
    retry: false,
  });
}

// What the server has switched on: { ai: 'on' | 'off', email: 'smtp' | 'terminal', ... }
export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => api.get('/health'),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

// Whether the server has AI suggestions switched on (it has a Gemini key).
export function useAiAvailable() {
  const { data } = useHealth();
  // Unknown (still loading) counts as "try it": a failed suggestion is harmless.
  return data ? data.ai === 'on' : true;
}

// The AI looks at a photo and suggests the type, title, description and severity.
export function useAnalyzePhoto() {
  return useMutation({ mutationFn: (formData) => api.post('/issues/analyze', formData) });
}

// Open reports of the same type within 50 m of a point: "is this the same problem?"
export function useNearbyIssues(point, category) {
  const lat = point?.lat.toFixed(5); // ~1 m: tiny pin moves reuse the cached answer
  const lng = point?.lng.toFixed(5);
  return useQuery({
    queryKey: ['issues', 'nearby', lat, lng, category],
    queryFn: async () => (await api.get(`/issues/nearby?lat=${lat}&lng=${lng}&category=${category}`)).issues,
    enabled: Boolean(point && category),
    staleTime: 30 * 1000,
  });
}

// "This affects me too": add or take back a +1. Updates every cached copy of the report.
export function useUpvote(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (add) => (add ? api.post(`/issues/${id}/upvote`) : api.delete(`/issues/${id}/upvote`)),
    onSuccess: ({ upvoteCount, hasUpvoted }) => {
      queryClient.setQueryData(issueKeys.detail(id), (issue) => issue && { ...issue, upvoteCount, hasUpvoted });
      queryClient.setQueriesData({ queryKey: ['issues', 'nearby'] }, (issues) =>
        issues?.map((issue) => (issue.id === id ? { ...issue, upvoteCount, hasUpvoted } : issue)),
      );
      queryClient.invalidateQueries({ queryKey: ['issues', 'map'] });
    },
  });
}

// Officers: their department's reports with one status, plus counts for every status.
export function useQueue({ status, sort, page }) {
  return useQuery({
    queryKey: ['officer', 'queue', status, sort, page],
    queryFn: () => api.get(`/officer/queue?${new URLSearchParams({ status, sort, page })}`),
    placeholderData: keepPreviousData,
  });
}

// Officers and admins: move a report to a new status (FormData: status, comment, photo?).
export function useUpdateStatus(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData) => api.patch(`/issues/${id}/status`, formData),
    onSuccess: ({ issue }) => {
      queryClient.setQueryData(issueKeys.detail(id), issue);
      queryClient.invalidateQueries({ queryKey: ['officer'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['issues', 'map'] });
    },
  });
}
