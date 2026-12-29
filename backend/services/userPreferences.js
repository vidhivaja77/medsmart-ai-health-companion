export function saveUserPreferences(model, userId, preferences) {
  const update = Object.fromEntries(
    Object.entries(preferences).map(([key, value]) => [`preferences.${key}`, value]),
  )
  return model.findByIdAndUpdate(
    userId,
    { $set: update, $unset: { 'preferences.notifications': 1 } },
    { returnDocument: 'after', runValidators: true, context: 'query' },
  ).select('_id name email profile preferences')
}
