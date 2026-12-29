import { Buffer } from 'node:buffer'
import bcrypt from 'bcryptjs'

export class PasswordChangeError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'PasswordChangeError'
    this.code = code
  }
}

export async function changeUserPassword(model, userId, currentPassword, newPassword) {
  if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 256) {
    throw new PasswordChangeError('Enter your current password.', 'invalid_current_password')
  }
  if (typeof newPassword !== 'string' || Buffer.byteLength(newPassword, 'utf8') < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
    throw new PasswordChangeError('New password must be at least 8 characters and no more than 72 UTF-8 bytes.', 'invalid_new_password')
  }

  const user = await model.findById(userId)
  if (!user) throw new PasswordChangeError('User not found.', 'not_found')
  if (!await bcrypt.compare(currentPassword, user.password)) {
    throw new PasswordChangeError('Current password is incorrect.', 'incorrect_current_password')
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12)
  const updatedUser = await model.findOneAndUpdate(
    { _id: userId, password: user.password },
    { $set: { password: hashedPassword } },
    { returnDocument: 'after', runValidators: true },
  ).select('_id')
  if (!updatedUser) throw new PasswordChangeError('Password changed during this request. Please try again.', 'password_changed')
  return updatedUser
}
