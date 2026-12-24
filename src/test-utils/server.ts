import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { http, publicHttp } from '@/services/http';

type Answer = { status: number; data?: unknown; headers?: Record<string, string> } | 'offline';
type Handler = (request: { url: string; method: string; body: unknown; headers: Record<string, string> }) => Answer;

/** Answer all requests of the app with `handler`. Returns the requests that were made. */
export function mockServer(handler: Handler) {
  const requests: Parameters<Handler>[0][] = [];

  const adapter = async (config: InternalAxiosRequestConfig) => {
    const request = {
      url: `${config.url}`.replace(/^https?:\/\/[^/]+\/api\/v1/, ''),
      method: config.method ?? 'get',
      body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
      headers: { ...config.headers.toJSON() } as Record<string, string>,
    };
    requests.push(request);
    // As with a real server, other requests can come in between
    await new Promise((resolve) => setTimeout(resolve, 0));

    const answer = handler(request);
    if (answer === 'offline') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    const response = {
      data: answer.data,
      status: answer.status,
      statusText: '',
      headers: answer.headers ?? {},
      config,
    };
    if (answer.status < 400) return response;
    throw new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
  };

  for (const client of [axios, http, publicHttp]) client.defaults.adapter = adapter;
  return requests;
}
