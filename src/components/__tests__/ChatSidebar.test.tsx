import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ChatSidebar from '../ChatSidebar'
import type { Conversation } from '../../hooks/useChatHistory'

const CHAT: Conversation = {
  id: 'chat-1',
  title: 'Trimado con 14 nudos',
  messages: [],
  tone: 'casual',
  diagnostic: false,
  createdAt: 1,
  updatedAt: 1,
  pinned: false,
}

function renderSidebar(isOpen: boolean) {
  const onClose = vi.fn()
  const view = render(
    <ChatSidebar
      isOpen={isOpen}
      onClose={onClose}
      chats={[CHAT]}
      activeId={CHAT.id}
      hasAnyChats
      onCreate={vi.fn()}
      onSelect={vi.fn()}
      onDelete={vi.fn()}
      onPin={vi.fn()}
      onRename={vi.fn()}
      onExport={() => null}
    />,
  )
  return { ...view, onClose }
}

describe('ChatSidebar', () => {
  it('exposes the panel as a modal dialog and moves focus inside it', () => {
    renderSidebar(true)

    const dialog = screen.getByRole('dialog', { name: 'Conversaciones' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('closes when Escape is pressed', () => {
    const { onClose } = renderSidebar(true)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('keeps the hidden panel out of the tab order', () => {
    const { container, onClose } = renderSidebar(false)

    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog).toHaveAttribute('inert')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('names every icon-only action of a chat row', () => {
    renderSidebar(true)

    expect(screen.getByRole('button', { name: 'Copiar chat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fijar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Renombrar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeInTheDocument()
  })
})
