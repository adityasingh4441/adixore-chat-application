import { useRef, useState } from 'react'

const MIN_WIDTH = 260
const MAX_WIDTH = 560
const DEFAULT_WIDTH = 356
const STORAGE_KEY = 'mellow.sidebar-width'
const clampWidth = (width) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width))

function getSavedWidth() {
  const savedWidth = Number(window.localStorage.getItem(STORAGE_KEY))
  return Number.isFinite(savedWidth) && savedWidth >= MIN_WIDTH && savedWidth <= MAX_WIDTH
    ? savedWidth
    : DEFAULT_WIDTH
}

export default function useSidebarResize() {
  const [width, setWidth] = useState(getSavedWidth)
  const dragStart = useRef(null)

  const saveWidth = (nextWidth) => {
    setWidth(nextWidth)
    window.localStorage.setItem(STORAGE_KEY, String(nextWidth))
  }

  const onPointerDown = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    dragStart.current = { x: event.clientX, width }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event) => {
    if (!dragStart.current) return
    setWidth(clampWidth(dragStart.current.width + event.clientX - dragStart.current.x))
  }

  const finishResize = (event) => {
    if (!dragStart.current) return
    const nextWidth = clampWidth(dragStart.current.width + event.clientX - dragStart.current.x)
    dragStart.current = null
    saveWidth(nextWidth)
  }

  const onKeyDown = (event) => {
    let nextWidth
    if (event.key === 'ArrowLeft') nextWidth = width - 16
    else if (event.key === 'ArrowRight') nextWidth = width + 16
    else if (event.key === 'Home') nextWidth = MIN_WIDTH
    else if (event.key === 'End') nextWidth = MAX_WIDTH
    else return
    event.preventDefault()
    saveWidth(clampWidth(nextWidth))
  }

  return {
    width,
    resizerProps: {
      className: 'sidebar-resizer',
      role: 'separator',
      'aria-label': 'Resize conversation sidebar',
      'aria-orientation': 'vertical',
      'aria-valuemin': MIN_WIDTH,
      'aria-valuemax': MAX_WIDTH,
      'aria-valuenow': width,
      tabIndex: 0,
      onPointerDown,
      onPointerMove,
      onPointerUp: finishResize,
      onPointerCancel: finishResize,
      onLostPointerCapture: finishResize,
      onKeyDown,
    },
  }
}
