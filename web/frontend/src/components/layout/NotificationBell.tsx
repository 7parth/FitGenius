import React, { useState, useEffect, useRef } from 'react'
import { Bell, CheckCheck, Trash2, Award, Zap, HeartPulse, Info } from 'lucide-react'
import { notificationsApi } from '@/lib/api'
import { AppNotification } from '@/types'

export const NotificationBell: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  const fetchUnreadCount = async () => {
    try {
      const data = await notificationsApi.getUnreadCount()
      setUnreadCount(data.unread_count)
    } catch {
      // Ignore errors silently if unauthenticated or offline
    }
  }

  const fetchNotifications = async () => {
    setLoading(true)
    try {
      const data = await notificationsApi.getNotifications(false, 1)
      setNotifications(data.items || [])
      setUnreadCount(data.unread_count || 0)
    } catch {
      // Ignore silently
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUnreadCount()
    const interval = setInterval(fetchUnreadCount, 45000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchNotifications()
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    if (isOpen) document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await notificationsApi.markAsRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllAsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnreadCount(0)
    } catch {
      // ignore
    }
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await notificationsApi.deleteNotification(id)
      setNotifications((prev) => {
        const item = prev.find((n) => n.id === id)
        if (item && !item.is_read) {
          setUnreadCount((count) => Math.max(0, count - 1))
        }
        return prev.filter((n) => n.id !== id)
      })
    } catch {
      // ignore
    }
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'achievement_unlocked':
        return <Award className="w-4 h-4 text-[#D97757]" />
      case 'streak_milestone':
        return <Zap className="w-4 h-4 text-[#2D6A4F]" />
      case 'workout_reminder':
      case 'recommendation_ready':
        return <HeartPulse className="w-4 h-4 text-[#1D3557]" />
      default:
        return <Info className="w-4 h-4 text-[#767872]" />
    }
  }

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="relative p-2 text-[#5E5F5C] hover:text-[#141413] rounded-[4px] hover:bg-[#E8E6DC] transition-colors focus:outline-none focus:ring-2 focus:ring-[#D97757]"
        aria-label={`Notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ''}`}
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-[2px] bg-[#D97757] text-[10px] font-mono font-bold text-white"
            aria-hidden="true"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[6px] bg-[#FAF9F5] border border-[#C7C7C0] shadow-[0_8px_24px_-8px_rgba(20,20,19,0.16)] z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E6DC] bg-[#F0EEE6]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-[#1C1B1B]">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-mono bg-[#141413] text-white rounded-[2px] font-medium">
                  {unreadCount} new
                </span>
              )}
            </div>
            {notifications.some((n) => !n.is_read) && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-[#141413] underline decoration-[#D97757] underline-offset-2 flex items-center gap-1 font-medium transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#D97757]" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#E8E6DC]">
            {loading ? (
              <div className="p-6 text-center text-xs text-[#5E5F5C]">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-[#5E5F5C]">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-35 text-[#87867F]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#1C1B1B]">No notifications yet</p>
                <p className="text-xs text-[#464742] mt-1">We'll alert you on milestone updates and AI recommendations.</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 transition-colors flex items-start gap-3 group ${
                    n.is_read ? 'bg-[#FAF9F5] opacity-75' : 'bg-[#F7F3F2]'
                  } hover:bg-[#F0EEE6]`}
                >
                  <div className="mt-0.5 p-1.5 rounded-[4px] bg-[#EBE7E6] border border-[#E8E6DC] shrink-0" aria-hidden="true">
                    {getIcon(n.notification_type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <h4 className={`text-xs font-semibold ${n.is_read ? 'text-[#5E5F5C]' : 'text-[#1C1B1B]'}`}>
                        {n.title}
                      </h4>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {!n.is_read && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkAsRead(n.id, e)}
                            title="Mark as read"
                            aria-label="Mark as read"
                            className="p-1 text-[#5E5F5C] hover:text-[#141413] transition-colors"
                          >
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDelete(n.id, e)}
                          title="Delete"
                          aria-label="Delete notification"
                          className="p-1 text-[#5E5F5C] hover:text-[#BA1A1A] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#464742] mt-0.5 line-clamp-2 leading-relaxed">
                      {n.body}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
