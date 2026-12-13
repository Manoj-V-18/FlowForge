import { axiosClient } from './axiosClient';

export async function fetchDashboardSummary(days = 7) {
  const { data } = await axiosClient.get('/dashboard/summary', {
    params: { days },
  });
  return data.data;
}
