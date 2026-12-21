// Re-export everything from the single centralized API client (lib/api.ts)
export {
  API_BASE_URL,
  ApiError,
  apiRequest,
  type ApiErrorPayload,
  type ApiRequestOptions,
} from "./api";
