import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { issueKeys } from './useIssues.js';

// Everything under ['admin'] is refreshed together after an admin changes something,
// so the numbers, lists and map always agree.
export const adminKeys = {
  all: ['admin'],
  stats: ['admin', 'stats'],
  issues: (list, page) => ['admin', 'issues', list, page],
  map: ['admin', 'map'],
  departments: ['admin', 'departments'],
  officers: ['admin', 'officers'],
};

export function useAdminStats() {
  return useQuery({ queryKey: adminKeys.stats, queryFn: () => api.get('/admin/stats'), staleTime: 30 * 1000 });
}

// list: 'triage' (waiting for review) or 'overdue' (open for more than 7 days)
export function useAdminIssues(list, page = 1) {
  return useQuery({
    queryKey: adminKeys.issues(list, page),
    queryFn: () => api.get(`/admin/issues?list=${list}&page=${page}`),
    placeholderData: keepPreviousData,
  });
}

export function useAdminMap() {
  return useQuery({ queryKey: adminKeys.map, queryFn: () => api.get('/admin/map'), staleTime: 30 * 1000 });
}

export function useDepartments({ enabled = true } = {}) {
  return useQuery({
    queryKey: adminKeys.departments,
    queryFn: async () => (await api.get('/departments')).departments,
    enabled,
  });
}

function useAdminMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export const useCreateDepartment = () => useAdminMutation((data) => api.post('/departments', data));
export const useUpdateDepartment = () =>
  useAdminMutation(({ id, ...changes }) => api.patch(`/departments/${id}`, changes));

export function useOfficers() {
  return useQuery({ queryKey: adminKeys.officers, queryFn: async () => (await api.get('/admin/officers')).officers });
}

export const useCreateOfficer = () => useAdminMutation((data) => api.post('/admin/officers', data));
export const useUpdateOfficer = () =>
  useAdminMutation(({ id, ...changes }) => api.patch(`/admin/officers/${id}`, changes));
export const useResendInvite = () => useMutation({ mutationFn: (id) => api.post(`/admin/officers/${id}/invite`) });

// Send a report to a department, or move it to another one: { departmentId, category?, comment? }
export function useAssignDepartment(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => api.patch(`/issues/${id}/department`, data),
    onSuccess: ({ issue }) => {
      queryClient.setQueryData(issueKeys.detail(id), issue);
      queryClient.invalidateQueries({ queryKey: adminKeys.all });
      queryClient.invalidateQueries({ queryKey: ['officer'] });
      queryClient.invalidateQueries({ queryKey: ['issues', 'map'] });
    },
  });
}

// The active department that handles a type of problem (where a new report would go)
export const departmentFor = (departments, category) =>
  departments?.find((d) => d.isActive && d.categories.includes(category)) ?? null;
