/**
 * HydroTrack - Water Intake Tracker Application
 *
 * Features:
 * - Dashboard with progress ring, quick-add buttons, stats
 * - Coach Chat modal with AI hydration coaching
 * - History view with charts and streak tracking
 * - Settings for personalization
 */

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Droplet,
  Plus,
  MessageCircle,
  Home as HomeIcon,
  Calendar,
  Settings as SettingsIcon,
  Flame,
  Clock,
  TrendingUp,
  Send,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent ID from workflow.json
const HYDRATION_COACH_AGENT_ID = "696946b39ea90559bbf3d7b4"

// TypeScript interfaces from response schema
interface CoachResponse {
  response_text: string
  tips: string[]
  encouragement: string
  hydration_fact: string
}

interface WaterLog {
  id: string
  timestamp: number
  amount: number
  date: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  tips?: string[]
  encouragement?: string
  hydration_fact?: string
}

interface UserSettings {
  name: string
  dailyGoal: number
  unit: 'ml' | 'oz'
  remindersEnabled: boolean
  reminderFrequency: number
}

// Sample data for demonstration
const SAMPLE_LOGS: WaterLog[] = [
  { id: '1', timestamp: Date.now() - 7200000, amount: 500, date: new Date().toISOString().split('T')[0] },
  { id: '2', timestamp: Date.now() - 14400000, amount: 250, date: new Date().toISOString().split('T')[0] },
  { id: '3', timestamp: Date.now() - 21600000, amount: 500, date: new Date().toISOString().split('T')[0] },

  { id: '4', timestamp: Date.now() - 86400000 - 3600000, amount: 750, date: new Date(Date.now() - 86400000).toISOString().split('T')[0] },
  { id: '5', timestamp: Date.now() - 86400000 - 7200000, amount: 500, date: new Date(Date.now() - 86400000).toISOString().split('T')[0] },
  { id: '6', timestamp: Date.now() - 86400000 - 14400000, amount: 500, date: new Date(Date.now() - 86400000).toISOString().split('T')[0] },
  { id: '7', timestamp: Date.now() - 86400000 - 21600000, amount: 250, date: new Date(Date.now() - 86400000).toISOString().split('T')[0] },

  { id: '8', timestamp: Date.now() - 172800000 - 3600000, amount: 500, date: new Date(Date.now() - 172800000).toISOString().split('T')[0] },
  { id: '9', timestamp: Date.now() - 172800000 - 10800000, amount: 500, date: new Date(Date.now() - 172800000).toISOString().split('T')[0] },
  { id: '10', timestamp: Date.now() - 172800000 - 18000000, amount: 500, date: new Date(Date.now() - 172800000).toISOString().split('T')[0] },
]

// Local storage keys
const STORAGE_KEYS = {
  LOGS: 'hydrotrack_logs',
  SETTINGS: 'hydrotrack_settings',
  STREAK: 'hydrotrack_streak'
}

// Helper functions
function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const ampm = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${ampm}`
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  const today = new Date().toISOString().split('T')[0]
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

  if (dateString === today) return 'Today'
  if (dateString === yesterday) return 'Yesterday'

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function mlToOz(ml: number): number {
  return Math.round(ml * 0.033814 * 10) / 10
}

function ozToMl(oz: number): number {
  return Math.round(oz * 29.5735)
}

// Progress Ring Component
function ProgressRing({ current, goal, size = 200 }: { current: number; goal: number; size?: number }) {
  const percentage = Math.min((current / goal) * 100, 100)
  const radius = (size - 20) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="12"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#gradient)"
          strokeWidth="12"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-3xl font-bold text-white">{Math.round(percentage)}%</div>
        <div className="text-sm text-gray-300 mt-1">{current}L / {goal}L</div>
      </div>
    </div>
  )
}

// Dashboard Screen Component
function DashboardScreen({
  logs,
  settings,
  onAddWater,
  onOpenChat
}: {
  logs: WaterLog[]
  settings: UserSettings
  onAddWater: (amount: number) => void
  onOpenChat: () => void
}) {
  const [customAmount, setCustomAmount] = useState('')
  const [showCustomInput, setShowCustomInput] = useState(false)

  const today = new Date().toISOString().split('T')[0]
  const todayLogs = logs.filter(log => log.date === today)
  const totalToday = todayLogs.reduce((sum, log) => sum + log.amount, 0)
  const totalTodayL = totalToday / 1000

  const glassCount = Math.floor(totalToday / 250)

  const lastDrinkTime = todayLogs.length > 0
    ? formatTime(Math.max(...todayLogs.map(log => log.timestamp)))
    : 'No drinks yet'

  const streak = calculateStreak(logs)

  const handleCustomAdd = () => {
    const amount = parseInt(customAmount)
    if (amount > 0 && amount <= 2000) {
      onAddWater(amount)
      setCustomAmount('')
      setShowCustomInput(false)
    }
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Greeting Header */}
      <div className="text-center pt-6">
        <h1 className="text-2xl font-bold text-white">
          {getGreeting()}, {settings.name}!
        </h1>
        <p className="text-cyan-200 mt-1">Stay hydrated today</p>
      </div>

      {/* Progress Ring Hero */}
      <div className="flex justify-center py-8">
        <ProgressRing current={totalTodayL} goal={settings.dailyGoal} size={220} />
      </div>

      {/* Quick-Add Buttons */}
      <div className="px-6">
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardContent className="pt-6">
            <div className="grid grid-cols-3 gap-3">
              <Button
                onClick={() => onAddWater(250)}
                className="h-20 flex flex-col gap-2 bg-gradient-to-br from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white border-0"
              >
                <Droplet className="h-6 w-6" />
                <span className="text-sm font-semibold">+250ml</span>
              </Button>
              <Button
                onClick={() => onAddWater(500)}
                className="h-20 flex flex-col gap-2 bg-gradient-to-br from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white border-0"
              >
                <Droplet className="h-6 w-6" />
                <span className="text-sm font-semibold">+500ml</span>
              </Button>
              <Button
                onClick={() => setShowCustomInput(!showCustomInput)}
                variant="outline"
                className="h-20 flex flex-col gap-2 bg-white/5 hover:bg-white/10 text-white border-white/30"
              >
                <Plus className="h-6 w-6" />
                <span className="text-sm font-semibold">Custom</span>
              </Button>
            </div>

            {showCustomInput && (
              <div className="mt-4 flex gap-2">
                <Input
                  type="number"
                  placeholder="Amount (ml)"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="bg-white/10 border-white/30 text-white placeholder:text-gray-400"
                  onKeyDown={(e) => e.key === 'Enter' && handleCustomAdd()}
                />
                <Button
                  onClick={handleCustomAdd}
                  className="bg-gradient-to-br from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600"
                >
                  Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stats Cards */}
      <div className="px-6 grid grid-cols-3 gap-3">
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardContent className="pt-4 text-center">
            <Droplet className="h-8 w-8 mx-auto text-cyan-400 mb-2" />
            <div className="text-2xl font-bold text-white">{glassCount}</div>
            <div className="text-xs text-gray-300">Glasses</div>
          </CardContent>
        </Card>

        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardContent className="pt-4 text-center">
            <Flame className="h-8 w-8 mx-auto text-orange-400 mb-2" />
            <div className="text-2xl font-bold text-white">{streak}</div>
            <div className="text-xs text-gray-300">Day Streak</div>
          </CardContent>
        </Card>

        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardContent className="pt-4 text-center">
            <Clock className="h-8 w-8 mx-auto text-blue-400 mb-2" />
            <div className="text-sm font-bold text-white">{lastDrinkTime.split(' ')[0]}</div>
            <div className="text-xs text-gray-300">Last Drink</div>
          </CardContent>
        </Card>
      </div>

      {/* Ask Coach Floating Button */}
      <div className="fixed bottom-24 right-6">
        <Button
          onClick={onOpenChat}
          size="lg"
          className="h-16 w-16 rounded-full shadow-lg bg-gradient-to-br from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white border-0"
        >
          <MessageCircle className="h-7 w-7" />
        </Button>
      </div>
    </div>
  )
}

// Coach Chat Modal Component
function CoachChatModal({
  open,
  onClose,
  logs,
  settings
}: {
  open: boolean
  onClose: () => void
  logs: WaterLog[]
  settings: UserSettings
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const quickPrompts = [
    "Tips for drinking more water",
    "Am I on track today?",
    "Best times to hydrate",
    "Health benefits of water"
  ]

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: Date.now()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    // Calculate progress context
    const today = new Date().toISOString().split('T')[0]
    const todayLogs = logs.filter(log => log.date === today)
    const totalToday = todayLogs.reduce((sum, log) => sum + log.amount, 0) / 1000
    const percentage = Math.round((totalToday / settings.dailyGoal) * 100)
    const streak = calculateStreak(logs)

    const contextMessage = `${text}\n\nContext: I've consumed ${totalToday}L out of my ${settings.dailyGoal}L goal today (${percentage}%). My current streak is ${streak} days.`

    const result = await callAIAgent(contextMessage, HYDRATION_COACH_AGENT_ID)

    setLoading(false)

    if (result.success && result.response.status === 'success') {
      const coachData = result.response.result as CoachResponse

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: coachData.response_text,
        timestamp: Date.now(),
        tips: coachData.tips,
        encouragement: coachData.encouragement,
        hydration_fact: coachData.hydration_fact
      }

      setMessages(prev => [...prev, assistantMessage])
    } else {
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I had trouble responding. Please try again.',
        timestamp: Date.now()
      }

      setMessages(prev => [...prev, errorMessage])
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl h-[600px] flex flex-col bg-gradient-to-br from-slate-900 to-slate-800 border-white/20 text-white p-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-2xl text-white">Hydration Coach</DialogTitle>
              <DialogDescription className="text-cyan-200">
                Ask me anything about staying hydrated
              </DialogDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="text-white hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </DialogHeader>

        <Separator className="bg-white/10" />

        {/* Chat Messages */}
        <ScrollArea className="flex-1 px-6">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="h-16 w-16 mx-auto text-cyan-400 mb-4 opacity-50" />
              <p className="text-gray-400">Start a conversation with your hydration coach</p>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex",
                    msg.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-lg px-4 py-3",
                      msg.role === 'user'
                        ? "bg-gradient-to-br from-cyan-500 to-blue-500 text-white"
                        : "bg-white/10 backdrop-blur text-white"
                    )}
                  >
                    <p className="text-sm leading-relaxed">{msg.content}</p>

                    {msg.role === 'assistant' && msg.tips && msg.tips.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/20">
                        <p className="text-xs font-semibold text-cyan-300 mb-2">Tips:</p>
                        <ul className="space-y-1">
                          {msg.tips.map((tip, i) => (
                            <li key={i} className="text-xs text-gray-200 flex gap-2">
                              <span className="text-cyan-400">•</span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.encouragement && (
                      <div className="mt-3 pt-3 border-t border-white/20">
                        <p className="text-xs font-semibold text-green-300 mb-1">Encouragement:</p>
                        <p className="text-xs text-gray-200">{msg.encouragement}</p>
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.hydration_fact && (
                      <div className="mt-3 pt-3 border-t border-white/20">
                        <p className="text-xs font-semibold text-blue-300 mb-1">Did you know?</p>
                        <p className="text-xs text-gray-200">{msg.hydration_fact}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white/10 backdrop-blur rounded-lg px-4 py-3">
                    <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Quick Prompts */}
        {messages.length === 0 && (
          <div className="px-6 pb-4">
            <p className="text-xs text-gray-400 mb-2">Quick prompts:</p>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((prompt, i) => (
                <Button
                  key={i}
                  variant="outline"
                  size="sm"
                  onClick={() => sendMessage(prompt)}
                  className="text-xs bg-white/5 hover:bg-white/10 text-white border-white/30"
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        )}

        <Separator className="bg-white/10" />

        {/* Input Field */}
        <div className="px-6 py-4">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
              placeholder="Ask about hydration..."
              disabled={loading}
              className="bg-white/10 border-white/30 text-white placeholder:text-gray-400"
            />
            <Button
              onClick={() => sendMessage(input)}
              disabled={loading || !input.trim()}
              className="bg-gradient-to-br from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// History Screen Component
function HistoryScreen({ logs, settings }: { logs: WaterLog[]; settings: UserSettings }) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week')

  const streak = calculateStreak(logs)

  // Group logs by date
  const logsByDate = logs.reduce((acc, log) => {
    if (!acc[log.date]) acc[log.date] = []
    acc[log.date].push(log)
    return acc
  }, {} as Record<string, WaterLog[]>)

  // Get dates for period
  const getDates = () => {
    const dates = []
    const today = new Date()
    const days = period === 'day' ? 1 : period === 'week' ? 7 : 30

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today)
      date.setDate(date.getDate() - i)
      dates.push(date.toISOString().split('T')[0])
    }

    return dates
  }

  const dates = getDates()
  const dailyTotals = dates.map(date => {
    const dayLogs = logsByDate[date] || []
    return dayLogs.reduce((sum, log) => sum + log.amount, 0) / 1000
  })

  const maxTotal = Math.max(...dailyTotals, settings.dailyGoal)

  // Get sorted dates with logs
  const sortedDates = Object.keys(logsByDate).sort().reverse()

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="pt-6 px-6">
        <h1 className="text-2xl font-bold text-white mb-2">History</h1>
        <p className="text-cyan-200">Track your hydration patterns</p>
      </div>

      {/* Streak Banner */}
      <div className="px-6">
        <Card className="bg-gradient-to-br from-orange-500/20 to-red-500/20 backdrop-blur border-orange-500/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Flame className="h-10 w-10 text-orange-400" />
                <div>
                  <div className="text-3xl font-bold text-white">{streak} Days</div>
                  <div className="text-sm text-orange-200">Current Streak</div>
                </div>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Period Toggle */}
      <div className="px-6">
        <div className="flex gap-2">
          <Button
            variant={period === 'day' ? 'default' : 'outline'}
            onClick={() => setPeriod('day')}
            className={period === 'day'
              ? 'bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
              : 'bg-white/5 hover:bg-white/10 text-white border-white/30'
            }
          >
            Day
          </Button>
          <Button
            variant={period === 'week' ? 'default' : 'outline'}
            onClick={() => setPeriod('week')}
            className={period === 'week'
              ? 'bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
              : 'bg-white/5 hover:bg-white/10 text-white border-white/30'
            }
          >
            Week
          </Button>
          <Button
            variant={period === 'month' ? 'default' : 'outline'}
            onClick={() => setPeriod('month')}
            className={period === 'month'
              ? 'bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
              : 'bg-white/5 hover:bg-white/10 text-white border-white/30'
            }
          >
            Month
          </Button>
        </div>
      </div>

      {/* Chart */}
      <div className="px-6">
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardHeader>
            <CardTitle className="text-white">Daily Intake</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48 flex items-end justify-between gap-1">
              {dailyTotals.map((total, i) => {
                const height = (total / maxTotal) * 100
                const goalHeight = (settings.dailyGoal / maxTotal) * 100
                const metGoal = total >= settings.dailyGoal

                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full relative" style={{ height: '100%' }}>
                      <div
                        className="absolute bottom-0 w-full bg-gradient-to-t from-cyan-500/20 to-transparent border-t-2 border-white/20"
                        style={{ height: `${goalHeight}%` }}
                      />
                      <div
                        className={cn(
                          "absolute bottom-0 w-full rounded-t transition-all",
                          metGoal
                            ? "bg-gradient-to-t from-cyan-500 to-blue-500"
                            : "bg-gradient-to-t from-cyan-500/50 to-blue-500/50"
                        )}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <div className="text-xs text-gray-400">
                      {period === 'day'
                        ? new Date(dates[i]).getHours() + 'h'
                        : new Date(dates[i]).getDate()
                      }
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex items-center justify-center gap-4 text-xs">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-gradient-to-br from-cyan-500 to-blue-500" />
                <span className="text-gray-300">Met Goal</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-gradient-to-br from-cyan-500/50 to-blue-500/50" />
                <span className="text-gray-300">Below Goal</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Breakdown */}
      <div className="px-6">
        <h3 className="text-lg font-semibold text-white mb-3">Recent Activity</h3>
        <div className="space-y-3">
          {sortedDates.slice(0, 7).map(date => {
            const dayLogs = logsByDate[date].sort((a, b) => b.timestamp - a.timestamp)
            const dayTotal = dayLogs.reduce((sum, log) => sum + log.amount, 0)

            return (
              <Card key={date} className="bg-white/10 backdrop-blur border-white/20">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-white text-base">{formatDate(date)}</CardTitle>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "font-semibold",
                        dayTotal >= settings.dailyGoal * 1000
                          ? "bg-green-500/20 text-green-300 border-green-500/30"
                          : "bg-gray-500/20 text-gray-300 border-gray-500/30"
                      )}
                    >
                      {(dayTotal / 1000).toFixed(1)}L
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {dayLogs.map(log => (
                      <div key={log.id} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <Droplet className="h-4 w-4 text-cyan-400" />
                          <span className="text-gray-300">{formatTime(log.timestamp)}</span>
                        </div>
                        <span className="text-white font-medium">{log.amount}ml</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// Settings Screen Component
function SettingsScreen({
  settings,
  onUpdateSettings
}: {
  settings: UserSettings
  onUpdateSettings: (settings: UserSettings) => void
}) {
  const [localSettings, setLocalSettings] = useState(settings)

  const handleSave = () => {
    onUpdateSettings(localSettings)
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="pt-6 px-6">
        <h1 className="text-2xl font-bold text-white mb-2">Settings</h1>
        <p className="text-cyan-200">Personalize your experience</p>
      </div>

      {/* Settings Cards */}
      <div className="px-6 space-y-4">
        {/* Profile */}
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardHeader>
            <CardTitle className="text-white">Profile</CardTitle>
            <CardDescription className="text-gray-300">Your personal information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-white mb-2 block">Name</Label>
              <Input
                id="name"
                value={localSettings.name}
                onChange={(e) => setLocalSettings(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter your name"
                className="bg-white/10 border-white/30 text-white placeholder:text-gray-400"
              />
            </div>
          </CardContent>
        </Card>

        {/* Daily Goal */}
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardHeader>
            <CardTitle className="text-white">Daily Goal</CardTitle>
            <CardDescription className="text-gray-300">Set your hydration target</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-white">Goal Amount</Label>
                <span className="text-2xl font-bold text-cyan-400">{localSettings.dailyGoal}L</span>
              </div>
              <Slider
                value={[localSettings.dailyGoal]}
                onValueChange={([value]) => setLocalSettings(prev => ({ ...prev, dailyGoal: value }))}
                min={1.5}
                max={4}
                step={0.1}
                className="py-4"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>1.5L</span>
                <span>4.0L</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Unit Preference */}
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardHeader>
            <CardTitle className="text-white">Unit Preference</CardTitle>
            <CardDescription className="text-gray-300">Choose your measurement unit</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Button
                variant={localSettings.unit === 'ml' ? 'default' : 'outline'}
                onClick={() => setLocalSettings(prev => ({ ...prev, unit: 'ml' }))}
                className={localSettings.unit === 'ml'
                  ? 'flex-1 bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
                  : 'flex-1 bg-white/5 hover:bg-white/10 text-white border-white/30'
                }
              >
                Milliliters (ml)
              </Button>
              <Button
                variant={localSettings.unit === 'oz' ? 'default' : 'outline'}
                onClick={() => setLocalSettings(prev => ({ ...prev, unit: 'oz' }))}
                className={localSettings.unit === 'oz'
                  ? 'flex-1 bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
                  : 'flex-1 bg-white/5 hover:bg-white/10 text-white border-white/30'
                }
              >
                Ounces (oz)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Reminders */}
        <Card className="bg-white/10 backdrop-blur border-white/20">
          <CardHeader>
            <CardTitle className="text-white">Reminders</CardTitle>
            <CardDescription className="text-gray-300">Stay on track with notifications</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="reminders" className="text-white">Enable Reminders</Label>
              <Button
                id="reminders"
                variant="outline"
                size="sm"
                onClick={() => setLocalSettings(prev => ({ ...prev, remindersEnabled: !prev.remindersEnabled }))}
                className={localSettings.remindersEnabled
                  ? 'bg-gradient-to-br from-cyan-500 to-blue-500 text-white border-0'
                  : 'bg-white/5 hover:bg-white/10 text-white border-white/30'
                }
              >
                {localSettings.remindersEnabled ? 'On' : 'Off'}
              </Button>
            </div>

            {localSettings.remindersEnabled && (
              <div>
                <Label className="text-white mb-2 block">Frequency (hours)</Label>
                <Slider
                  value={[localSettings.reminderFrequency]}
                  onValueChange={([value]) => setLocalSettings(prev => ({ ...prev, reminderFrequency: value }))}
                  min={1}
                  max={4}
                  step={1}
                  className="py-4"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>Every hour</span>
                  <span className="font-semibold text-cyan-400">{localSettings.reminderFrequency}h</span>
                  <span>Every 4 hours</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Save Button */}
        <Button
          onClick={handleSave}
          className="w-full h-12 bg-gradient-to-br from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white border-0 font-semibold"
        >
          Save Settings
        </Button>
      </div>
    </div>
  )
}

// Bottom Navigation Component
function BottomNav({ activeTab, onTabChange }: { activeTab: string; onTabChange: (tab: string) => void }) {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: HomeIcon },
    { id: 'history', label: 'History', icon: Calendar },
    { id: 'settings', label: 'Settings', icon: SettingsIcon }
  ]

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-white/10">
      <div className="flex items-center justify-around h-16">
        {tabs.map(tab => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors",
                isActive ? "text-cyan-400" : "text-gray-400 hover:text-gray-300"
              )}
            >
              <Icon className={cn("h-6 w-6", isActive && "scale-110")} />
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Helper function to calculate streak
function calculateStreak(logs: WaterLog[]): number {
  const logsByDate = logs.reduce((acc, log) => {
    if (!acc[log.date]) acc[log.date] = []
    acc[log.date].push(log)
    return acc
  }, {} as Record<string, WaterLog[]>)

  let streak = 0
  const today = new Date()

  for (let i = 0; i < 365; i++) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const dateStr = date.toISOString().split('T')[0]

    const dayLogs = logsByDate[dateStr] || []
    const dayTotal = dayLogs.reduce((sum, log) => sum + log.amount, 0)

    if (dayTotal >= 1500) {
      streak++
    } else if (i > 0) {
      break
    }
  }

  return streak
}

// Main App Component
export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [chatOpen, setChatOpen] = useState(false)
  const [logs, setLogs] = useState<WaterLog[]>([])
  const [settings, setSettings] = useState<UserSettings>({
    name: 'Friend',
    dailyGoal: 2.5,
    unit: 'ml',
    remindersEnabled: true,
    reminderFrequency: 2
  })

  // Load data from localStorage on mount
  useEffect(() => {
    const savedLogs = localStorage.getItem(STORAGE_KEYS.LOGS)
    const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS)

    if (savedLogs) {
      try {
        setLogs(JSON.parse(savedLogs))
      } catch {
        setLogs(SAMPLE_LOGS)
      }
    } else {
      setLogs(SAMPLE_LOGS)
    }

    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings))
      } catch {
        // Use default settings
      }
    }
  }, [])

  // Save logs to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs))
  }, [logs])

  // Save settings to localStorage
  const handleUpdateSettings = (newSettings: UserSettings) => {
    setSettings(newSettings)
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(newSettings))
  }

  // Add water log
  const handleAddWater = (amount: number) => {
    const newLog: WaterLog = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      amount,
      date: new Date().toISOString().split('T')[0]
    }

    setLogs(prev => [...prev, newLog])
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-cyan-900 to-blue-800">
      {/* Main Content */}
      <div className="max-w-md mx-auto">
        {activeTab === 'dashboard' && (
          <DashboardScreen
            logs={logs}
            settings={settings}
            onAddWater={handleAddWater}
            onOpenChat={() => setChatOpen(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryScreen logs={logs} settings={settings} />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen settings={settings} onUpdateSettings={handleUpdateSettings} />
        )}
      </div>

      {/* Bottom Navigation */}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Coach Chat Modal */}
      <CoachChatModal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        logs={logs}
        settings={settings}
      />
    </div>
  )
}
