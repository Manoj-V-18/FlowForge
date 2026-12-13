import { axiosClient } from './axiosClient';

export async function listRuns(params = {}) {
  const { data } = await axiosClient.get('/runs', { params });
  return data.data;
}

export async function getRun(id) {
  const { data } = await axiosClient.get(`/runs/${id}`);
  return data.data.run;
}

export async function retryRun(id) {
  const { data } = await axiosClient.post(`/runs/${id}/retry`);
  return data.data.run;
}
