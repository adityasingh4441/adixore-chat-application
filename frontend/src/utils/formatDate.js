export function timeLabel(date) {
  if (!date) return ''
  const value = new Date(date)
  return value.toDateString() === new Date().toDateString()
    ? value.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : value.toLocaleDateString([], { month: 'short', day: 'numeric' })
}
