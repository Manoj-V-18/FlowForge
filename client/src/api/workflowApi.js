import { axiosClient } from './axiosClient';

export async function listWorkflows(params = {}) {
  const { data } = await axiosClient.get('/workflows', { params });
  return data.data;
}

export async function getWorkflow(id) {
  const { data } = await axiosClient.get(`/workflows/${id}`);
  return data.data.workflow;
}

export async function createWorkflow(payload) {
  const { data } = await axiosClient.post('/workflows', payload);
  return data.data;
}

export async function updateWorkflow(id, payload) {
  const { data } = await axiosClient.put(`/workflows/${id}`, payload);
  return data.data;
}

export async function updateWorkflowStatus(id, isActive) {
  const { data } = await axiosClient.patch(`/workflows/${id}/status`, { isActive });
  return data.data.workflow;
}

export async function rotateWebhookToken(id) {
  const { data } = await axiosClient.post(`/workflows/${id}/webhook-token`);
  return data.data;
}

export async function executeWorkflow(id, triggerData = {}) {
  const { data } = await axiosClient.post(`/workflows/${id}/execute`, { triggerData });
  return data.data.run;
}

export async function deleteWorkflow(id) {
  const { data } = await axiosClient.delete(`/workflows/${id}`);
  return data;
}
