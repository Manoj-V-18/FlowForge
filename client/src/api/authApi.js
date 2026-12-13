import { axiosClient } from './axiosClient';

export async function loginRequest(credentials) {
  const { data } = await axiosClient.post('/auth/login', credentials);
  return data.data;
}

export async function registerRequest(payload) {
  const { data } = await axiosClient.post('/auth/register', payload);
  return data.data;
}

export async function fetchMeRequest() {
  const { data } = await axiosClient.get('/auth/me');
  return data.data.user;
}
