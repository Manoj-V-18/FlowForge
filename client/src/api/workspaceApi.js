import { axiosClient } from './axiosClient';

export async function fetchApiHealth() {
  const { data } = await axiosClient.get('/health');
  return data.data;
}

export async function listRecords(limit = 25) {
  const { data } = await axiosClient.get('/workspace/records', { params: { limit } });
  return data.data.items;
}

export async function listNotifications(limit = 25) {
  const { data } = await axiosClient.get('/workspace/notifications', { params: { limit } });
  return data.data.items;
}

export async function markNotificationRead(id) {
  const { data } = await axiosClient.patch(`/workspace/notifications/${id}/read`);
  return data.data.notification;
}
