/// <reference types="vite/client" />
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/store/authStore'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
})

// ─── Request interceptor — attach access token ────────────────────────────────
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().accessToken
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// ─── Response interceptor — token refresh on 401 ─────────────────────────────
let isRefreshing = false
let failedQueue: Array<{ resolve: (value: string) => void; reject: (reason?: unknown) => void }> = []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token!)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        }).catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = useAuthStore.getState().refreshToken
      if (!refreshToken) {
        useAuthStore.getState().logout()
        return Promise.reject(error)
      }

      try {
        const response = await axios.post(`${BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken
        })
        const { access_token, refresh_token } = response.data
        useAuthStore.getState().setTokens(access_token, refresh_token)
        processQueue(null, access_token)
        originalRequest.headers.Authorization = `Bearer ${access_token}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        useAuthStore.getState().logout()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (typeof data?.detail === 'string') return data.detail
    if (Array.isArray(data?.detail)) return data.detail.map((e: { msg: string }) => e.msg).join(', ')
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'An unexpected error occurred'
}

export const notificationsApi = {
  getNotifications: (unreadOnly = false, page = 1) =>
    api.get(`/notifications?unread_only=${unreadOnly}&page=${page}`).then((r) => r.data),
  getUnreadCount: () =>
    api.get<{ unread_count: number }>('/notifications/unread-count').then((r) => r.data),
  markAsRead: (id: string) =>
    api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllAsRead: () =>
    api.post('/notifications/read-all').then((r) => r.data),
  deleteNotification: (id: string) =>
    api.delete(`/notifications/${id}`).then((r) => r.data),
}

export const exportUserData = async () => {
  const response = await api.get('/profile/export', { responseType: 'blob' })
  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'fitgenius_user_data.json')
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export const deleteAccount = (password: string) =>
  api.delete('/profile/account', { data: { password, confirm: true } })

export const nutritionApi = {
  getTodaySummary: (date?: string) =>
    api.get(`/nutrition/today${date ? `?target_date=${date}` : ''}`).then((r) => r.data),
  getHistory: (days: 7 | 30 | 90, endDate?: string) =>
    api
      .get('/nutrition/history', { params: { days, ...(endDate ? { end_date: endDate } : {}) } })
      .then((r) => r.data),
  logMeal: (data: { name: string; meal_type: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; log_date?: string }) =>
    api.post('/nutrition/log', data).then((r) => r.data),
  updateLog: (
    id: string,
    data: { name?: string; meal_type?: string; calories?: number; protein_g?: number; carbs_g?: number; fat_g?: number; log_date?: string },
  ) => api.patch(`/nutrition/log/${id}`, data).then((r) => r.data),
  deleteLog: (id: string) =>
    api.delete(`/nutrition/log/${id}`).then((r) => r.data),
  getGoals: () =>
    api.get('/nutrition/goals').then((r) => r.data),
  updateGoals: (data: {
    target_calories?: number
    target_protein_g?: number
    target_carbs_g?: number
    target_fat_g?: number
    target_water_ml?: number
    goal_type?: string
    dietary_preference?: string
  }) => api.put('/nutrition/goals', data).then((r) => r.data),
  logWater: (amount_ml: number, log_date?: string) =>
    api.post('/nutrition/water', { amount_ml, ...(log_date ? { log_date } : {}) }).then((r) => r.data),
  setDailyWater: (total_water_ml: number, log_date?: string) =>
    api.put('/nutrition/water', { total_water_ml, ...(log_date ? { log_date } : {}) }).then((r) => r.data),
  getAiRecommendations: (
    target_meal = 'lunch',
    max_calories = 600,
    options?: { target_date?: string; cravings?: string },
  ) =>
    api
      .post('/nutrition/ai-recommend', {
        target_meal,
        max_calories,
        ...(options?.target_date ? { target_date: options.target_date } : {}),
        ...(options?.cravings?.trim() ? { cravings: options.cravings.trim() } : {}),
      })
      .then((r) => r.data),
}

export default api

