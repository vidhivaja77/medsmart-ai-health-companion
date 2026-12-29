export function findUserPrescriptions(model, userId) {
  return model.find({ user: userId }).sort({ createdAt: -1 })
}

export function findUserDoseRecords(model, userId) {
  return model.find({ user: userId }).sort({ date: -1, createdAt: -1 })
}
