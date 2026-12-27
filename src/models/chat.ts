import type { Locale } from './i18n'

export type ChatRole = 'user' | 'bot'
/** A question with choices under an answer. */
export interface ChatAsk {
  q: string
  options: string[]
  /** The choice made, or that the question was closed. */
  picked?: string
  dismissed?: boolean
}
export interface ChatMessage {
  id: number
  role: ChatRole
  text: string
  at: Date
  streaming?: boolean
  stopped?: boolean
  ask?: ChatAsk
}
/** A past conversation. */
export interface ChatSession {
  id: string
  title: string
  at: Date
  messages: ChatMessage[]
}
/** One earlier turn, as sent to the server. */
export interface ChatTurn {
  role: ChatRole
  text: string
}

export type ChatMode = 'floating' | 'overlay' | 'dock'
/** The layout in use: on a phone it is always the sheet that comes up from below. */
export type ChatView = ChatMode | 'sheet'
export interface ChatWindow {
  left: number
  top: number
  width: number
  height: number
}

export interface ChatState {
  open: boolean
  mode: ChatMode
  /** The layout in use right now: narrow windows fall back to the overlay. */
  view: ChatView
  dockWidth: number
  float: ChatWindow | null
  messages: ChatMessage[]
  archive: ChatSession[]
  showHistory: boolean
  typing: boolean
  status: string
}

/** What an answer streams back. */
export type ChatEvent = { type: 'start' | 'end' } | { type: 'status' | 'delta'; text?: string } | { type: 'error'; message?: string }

/** Something the assistant does to the page: [[show:projects]], [[set:theme=light]]. */
export type ChatTag = [verb: string, value: string]

export interface ChatRequest {
  message?: unknown
  history?: unknown
  locale?: Locale
}
