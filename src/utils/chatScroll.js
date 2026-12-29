export function scrollChatToLatest(container) {
  if (!container) return false
  container.scrollTop = container.scrollHeight
  return true
}
