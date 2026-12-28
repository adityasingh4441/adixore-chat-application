import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import mongoSanitize from 'express-mongo-sanitize'
import rateLimit from 'express-rate-limit'
import multer from 'multer'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { fileTypeFromBuffer, fileTypeFromFile } from 'file-type'
import { Server } from 'socket.io'
import { Conversation, Message, User } from './models.js'

const requiredEnv = ['MONGODB_URI', 'JWT_SECRET']
for (const key of requiredEnv) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`)
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.')
}

const app = express()
const server = http.createServer(app)
const uploadPath = fileURLToPath(new URL('../uploads/', import.meta.url))
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
const clientOrigin = new URL(clientUrl)
const allowedClientOrigins = new Set([clientOrigin.origin])
if (clientOrigin.hostname === 'localhost' || clientOrigin.hostname === '127.0.0.1') {
  clientOrigin.hostname = clientOrigin.hostname === 'localhost' ? '127.0.0.1' : 'localhost'
  allowedClientOrigins.add(clientOrigin.origin)
}
const corsOrigins = [...allowedClientOrigins]
const io = new Server(server, { cors: { origin: corsOrigins, methods: ['GET', 'POST'] } })

app.use(helmet())
app.use(cors({ origin: corsOrigins }))
app.use(express.json({ limit: '20kb' }))
app.use(mongoSanitize())

const allowedFileTypes = new Map([
  ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.png', 'image/png'],
  ['.gif', 'image/gif'], ['.webp', 'image/webp'], ['.avif', 'image/avif'],
  ['.pdf', 'application/pdf'], ['.txt', 'text/plain'], ['.csv', 'text/csv'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xls', 'application/vnd.ms-excel'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.ppt', 'application/vnd.ms-powerpoint'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['.zip', 'application/zip'],
])
const allowedAvatarTypes = new Map([
  ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.png', 'image/png'],
  ['.gif', 'image/gif'], ['.webp', 'image/webp'], ['.avif', 'image/avif'],
])
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const originalName = file.originalname.split(/[\\/]/).pop()
    const extension = path.extname(originalName).toLowerCase()
    if (allowedFileTypes.get(extension) !== file.mimetype) {
      const error = new Error('Choose an image, PDF, text/CSV file, Office document, or ZIP archive.')
      error.code = 'UNSUPPORTED_FILE_TYPE'
      return callback(error)
    }
    return callback(null, true)
  },
})
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => {
      mkdir(uploadPath, { recursive: true }).then(() => callback(null, uploadPath), callback)
    },
    filename: (_req, file, callback) => {
      const originalName = file.originalname.split(/[\\/]/).pop()
      callback(null, `${randomUUID()}${path.extname(originalName).toLowerCase()}`)
    },
  }),
  limits: { files: 1 },
  fileFilter: (_req, file, callback) => {
    const originalName = file.originalname.split(/[\\/]/).pop()
    const extension = path.extname(originalName).toLowerCase()
    if (allowedAvatarTypes.get(extension) !== file.mimetype) {
      const error = new Error('Choose a JPEG, PNG, GIF, WebP, or AVIF profile picture.')
      error.code = 'UNSUPPORTED_AVATAR_TYPE'
      return callback(error)
    }
    return callback(null, true)
  },
})
const uploadRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false })
const accountRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false })
const authRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false })

const createToken = (id) => jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '7d' })
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  bio: user.bio,
  lastSeen: user.lastSeen,
  avatarUrl: user.profilePic ? `/users/${user._id}/avatar?v=${encodeURIComponent(user.profilePic)}` : null,
})
const publicMessageSender = (sender) => ({
  _id: sender._id,
  name: sender.name,
  avatarUrl: sender.profilePic ? `/users/${sender._id}/avatar?v=${encodeURIComponent(sender.profilePic)}` : null,
})
const fail = (res, status, message) => res.status(status).json({ message })

function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return fail(res, 401, 'Authentication required.')
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).sub
    return next()
  } catch {
    return fail(res, 401, 'Your session has expired. Please log in again.')
  }
}

function validId(id) {
  return mongoose.isValidObjectId(id)
}

function serializeMessage(message) {
  const result = message.toObject()
  result.attachments = (result.attachments || []).map(({ _id, originalName, mimeType, size }) => ({ _id, originalName, mimeType, size }))
  if (result.sender) result.sender = publicMessageSender(result.sender)
  return result
}

function clearTimestamp(conversation, userId) {
  return conversation.clearedAt.find((entry) => entry.user.toString() === userId)?.at
}

function setClearTimestamp(conversation, userId, at = new Date()) {
  const entry = conversation.clearedAt.find((item) => item.user.toString() === userId)
  if (entry) entry.at = at
  else conversation.clearedAt.push({ user: userId, at })
}

async function persistMessage(conversationId, userId, text, attachments = []) {
  const conversation = await Conversation.findOne({ _id: conversationId, participants: userId })
  if (!conversation) return null
  if (conversation.blockedBy.length) {
    const error = new Error('Messaging is unavailable while this conversation is blocked.')
    error.code = 'CONVERSATION_BLOCKED'
    throw error
  }
  const message = await Message.create({ conversation: conversationId, sender: userId, text, attachments, readBy: [userId] })
  conversation.hiddenBy = []
  conversation.lastMessage = message.id
  await conversation.save()
  const populated = await message.populate('sender', 'name profilePic')
  const result = serializeMessage(populated)
  for (const participant of conversation.participants) io.to(`user:${participant}`).emit('message:new', result)
  return result
}

async function isMember(conversationId, userId) {
  if (!validId(conversationId)) return false
  return Boolean(await Conversation.exists({ _id: conversationId, participants: userId }))
}

async function removeStoredFile(filePath) {
  try {
    await unlink(filePath)
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(error)
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))

app.post('/api/auth/register', authRateLimit, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (name.length < 2 || name.length > 60) return fail(res, 400, 'Name must be between 2 and 60 characters.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'Enter a valid email address.')
    if (password.length < 8 || password.length > 72) return fail(res, 400, 'Password must be between 8 and 72 characters.')
    if (await User.exists({ email })) return fail(res, 409, 'An account with this email already exists.')
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) })
    return res.status(201).json({ token: createToken(user.id), user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/auth/login', authRateLimit, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const user = await User.findOne({ email }).select('+password')
    if (!user || !(await bcrypt.compare(password, user.password))) return fail(res, 401, 'Email or password is incorrect.')
    return res.json({ token: createToken(user.id), user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/auth/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return fail(res, 401, 'Account not found.')
    return res.json({ user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.patch('/api/auth/profile', authenticate, accountRateLimit, avatarUpload.single('avatar'), async (req, res, next) => {
  let avatarSaved = false
  try {
    if (req.body?.email !== undefined) return fail(res, 400, 'Email changes are unavailable until email verification is set up.')
    const name = req.body?.name === undefined ? undefined : typeof req.body.name === 'string' ? req.body.name.trim() : ''
    const bio = req.body?.bio === undefined ? undefined : typeof req.body.bio === 'string' ? req.body.bio.trim() : ''
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
    const removeAvatar = req.body?.removeAvatar === 'true'
    if (name !== undefined && (name.length < 2 || name.length > 60)) return fail(res, 400, 'Name must be between 2 and 60 characters.')
    if (bio !== undefined && bio.length > 160) return fail(res, 400, 'Bio must be 160 characters or fewer.')
    if (Boolean(currentPassword) !== Boolean(newPassword)) return fail(res, 400, 'Enter both your current and new password.')
    if (newPassword && (newPassword.length < 8 || newPassword.length > 72)) return fail(res, 400, 'New password must be between 8 and 72 characters.')
    if (removeAvatar && req.file) return fail(res, 400, 'Choose either a new profile picture or remove the current one.')
    if (name === undefined && bio === undefined && !currentPassword && !req.file && !removeAvatar) return fail(res, 400, 'Make at least one account change.')
    if (req.file) {
      const detectedType = await fileTypeFromFile(req.file.path)
      if (detectedType?.mime !== req.file.mimetype || !req.file.mimetype.startsWith('image/')) {
        return fail(res, 415, 'Profile picture contents do not match the selected image type.')
      }
    }

    const user = await User.findById(req.userId).select('+password')
    if (!user) return fail(res, 401, 'Account not found.')
    if (currentPassword && !(await bcrypt.compare(currentPassword, user.password))) return fail(res, 401, 'Current password is incorrect.')
    if (name !== undefined) user.name = name
    if (bio !== undefined) user.bio = bio
    if (newPassword) user.password = await bcrypt.hash(newPassword, 12)

    const previousAvatar = user.profilePic
    if (req.file) {
      user.profilePic = req.file.filename
      user.profilePicType = req.file.mimetype
    } else if (removeAvatar) {
      user.profilePic = ''
      user.profilePicType = ''
    }

    await user.save()
    avatarSaved = Boolean(req.file)
    if (previousAvatar && previousAvatar !== user.profilePic) await removeStoredFile(path.join(uploadPath, path.basename(previousAvatar)))
    return res.json({ user: publicUser(user) })
  } catch (error) {
    return next(error)
  } finally {
    if (req.file && !avatarSaved) await removeStoredFile(req.file.path)
  }
})

app.get('/api/users/:id/avatar', authenticate, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return fail(res, 404, 'Profile picture not found.')
    const user = await User.findById(req.params.id).select('profilePic profilePicType')
    if (!user?.profilePic || path.basename(user.profilePic) !== user.profilePic) return fail(res, 404, 'Profile picture not found.')
    const avatarPath = path.join(uploadPath, user.profilePic)
    return res.type(user.profilePicType).set('X-Content-Type-Options', 'nosniff').sendFile(avatarPath, (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/users', authenticate, async (req, res, next) => {
  try {
    const query = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : ''
    if (query.length < 2) return res.json({ users: [] })
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const users = await User.find({
      _id: { $ne: req.userId },
      $or: [{ name: { $regex: escaped, $options: 'i' } }, { email: { $regex: escaped, $options: 'i' } }],
    }).limit(12).select('name email bio lastSeen profilePic')
    return res.json({ users: users.map(publicUser) })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/conversations', authenticate, async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ participants: req.userId, hiddenBy: { $ne: req.userId } })
      .populate('participants', 'name email bio lastSeen profilePic')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name profilePic' } })
      .sort({ updatedAt: -1 })
    return res.json({
      conversations: conversations.map((conversation) => {
        const result = conversation.toObject()
        result.participants = result.participants.map(publicUser)
        if (conversation.lastMessage) result.lastMessage = serializeMessage(conversation.lastMessage)
        const cutoff = clearTimestamp(conversation, req.userId)
        if (cutoff && result.lastMessage && result.lastMessage.createdAt <= cutoff) result.lastMessage = null
        return result
      }),
    })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/conversations', authenticate, async (req, res, next) => {
  try {
    const recipientId = req.body?.userId
    if (!validId(recipientId) || recipientId === req.userId) return fail(res, 400, 'Choose a valid person to chat with.')
    if (!(await User.exists({ _id: recipientId }))) return fail(res, 404, 'User not found.')
    const directKey = [req.userId, recipientId].sort().join(':')
    const conversation = await Conversation.findOneAndUpdate(
      { directKey },
      { $setOnInsert: { participants: [req.userId, recipientId], directKey } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ).populate('participants', 'name email bio lastSeen profilePic')
    const result = conversation.toObject()
    result.participants = result.participants.map(publicUser)
    return res.status(200).json({ conversation: result })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/conversations/:id/messages', authenticate, async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.userId }).select('clearedAt')
    if (!conversation) return fail(res, 404, 'Conversation not found.')
    const before = req.query.before && !Number.isNaN(Date.parse(req.query.before)) ? new Date(req.query.before) : null
    const cutoff = clearTimestamp(conversation, req.userId)
    const createdAt = { ...(cutoff ? { $gt: cutoff } : {}), ...(before ? { $lt: before } : {}) }
    const filter = { conversation: req.params.id, ...(Object.keys(createdAt).length ? { createdAt } : {}) }
    const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(60).populate('sender', 'name profilePic')
    return res.json({ messages: messages.reverse().map(serializeMessage) })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/conversations/:id/search', authenticate, async (req, res, next) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : ''
    if (query.length < 2) return res.json({ messages: [] })
    const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.userId }).select('clearedAt')
    if (!conversation) return fail(res, 404, 'Conversation not found.')
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const cutoff = clearTimestamp(conversation, req.userId)
    const messages = await Message.find({
      conversation: req.params.id,
      ...(cutoff ? { createdAt: { $gt: cutoff } } : {}),
      $or: [
        { text: { $regex: escaped, $options: 'i' } },
        { 'attachments.originalName': { $regex: escaped, $options: 'i' } },
      ],
    }).sort({ createdAt: -1 }).limit(50).populate('sender', 'name profilePic')
    return res.json({ messages: messages.map(serializeMessage) })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/conversations/:id/messages', authenticate, async (req, res, next) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
    if (!text || text.length > 4000) return fail(res, 400, 'Message must be between 1 and 4000 characters.')
    if (!(await isMember(req.params.id, req.userId))) return fail(res, 404, 'Conversation not found.')
    const message = await persistMessage(req.params.id, req.userId, text)
    return res.status(201).json({ message })
  } catch (error) {
    return next(error)
  }
})

app.patch('/api/conversations/:id/settings', authenticate, async (req, res, next) => {
  try {
    const { muted, blocked } = req.body || {}
    if (typeof muted !== 'boolean' && typeof blocked !== 'boolean') return fail(res, 400, 'Choose a valid conversation setting.')
    const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.userId })
    if (!conversation) return fail(res, 404, 'Conversation not found.')
    if (typeof muted === 'boolean') {
      conversation.mutedBy = muted
        ? [...new Set([...conversation.mutedBy.map(String), req.userId])]
        : conversation.mutedBy.filter((id) => id.toString() !== req.userId)
    }
    if (typeof blocked === 'boolean') {
      conversation.blockedBy = blocked
        ? [...new Set([...conversation.blockedBy.map(String), req.userId])]
        : conversation.blockedBy.filter((id) => id.toString() !== req.userId)
    }
    await conversation.save()
    return res.json({
      settings: {
        muted: conversation.mutedBy.some((id) => id.toString() === req.userId),
        blocked: conversation.blockedBy.some((id) => id.toString() === req.userId),
        blockedByOther: conversation.blockedBy.some((id) => id.toString() !== req.userId),
      },
    })
  } catch (error) {
    return next(error)
  }
})

app.delete('/api/conversations/:id/messages', authenticate, async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.userId })
    if (!conversation) return fail(res, 404, 'Conversation not found.')
    const at = new Date()
    setClearTimestamp(conversation, req.userId, at)
    await conversation.save()
    return res.json({ clearedAt: at })
  } catch (error) {
    return next(error)
  }
})

app.delete('/api/conversations/:id', authenticate, async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.userId })
    if (!conversation) return fail(res, 404, 'Conversation not found.')
    if (!conversation.hiddenBy.some((id) => id.toString() === req.userId)) conversation.hiddenBy.push(req.userId)
    setClearTimestamp(conversation, req.userId)
    await conversation.save()
    return res.json({ message: 'Conversation deleted for you.' })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/conversations/:id/attachments', authenticate, uploadRateLimit, upload.single('file'), async (req, res, next) => {
  const file = req.file
  if (!file) return fail(res, 400, 'Choose a file to send.')
  try {
    if (!(await isMember(req.params.id, req.userId))) return fail(res, 404, 'Conversation not found.')
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
    if (text.length > 4000) return fail(res, 400, 'Message text must be 4000 characters or fewer.')
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      const detectedType = await fileTypeFromBuffer(file.buffer)
      if (detectedType?.mime !== file.mimetype) return fail(res, 415, 'File contents do not match the selected file type.')
    }

    const originalName = file.originalname.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 255) || 'attachment'
    const extension = path.extname(originalName).toLowerCase()
    const storageName = `${randomUUID()}${extension}`
    const storagePath = path.join(uploadPath, storageName)
    await mkdir(uploadPath, { recursive: true })
    await writeFile(storagePath, file.buffer, { flag: 'wx' })

    try {
      const message = await persistMessage(req.params.id, req.userId, text, [{
        originalName,
        storageName,
        mimeType: file.mimetype,
        size: file.size,
      }])
      if (!message) {
        await removeStoredFile(storagePath)
        return fail(res, 404, 'Conversation not found.')
      }
      return res.status(201).json({ message })
    } catch (error) {
      await removeStoredFile(storagePath)
      return next(error)
    }
  } catch (error) {
    return next(error)
  }
})

app.get('/api/messages/:messageId/attachments/:attachmentId', authenticate, async (req, res, next) => {
  try {
    if (!validId(req.params.messageId) || !validId(req.params.attachmentId)) return fail(res, 404, 'File not found.')
    const message = await Message.findOne({ _id: req.params.messageId, 'attachments._id': req.params.attachmentId })
    if (!message) return fail(res, 404, 'File not found.')
    const conversation = await Conversation.findOne({ _id: message.conversation, participants: req.userId }).select('clearedAt hiddenBy')
    const cutoff = conversation && clearTimestamp(conversation, req.userId)
    if (!conversation || conversation.hiddenBy.some((id) => id.toString() === req.userId) || (cutoff && message.createdAt <= cutoff)) return fail(res, 404, 'File not found.')
    const attachment = message.attachments.id(req.params.attachmentId)
    if (!attachment || path.basename(attachment.storageName) !== attachment.storageName) return fail(res, 404, 'File not found.')
    const storagePath = path.join(uploadPath, attachment.storageName)
    return res.download(storagePath, attachment.originalName, {
      headers: { 'X-Content-Type-Options': 'nosniff' },
    }, (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    return next(error)
  }
})

app.use((error, req, res, _next) => {
  if (error.code === 'CONVERSATION_BLOCKED') return fail(res, 403, error.message)
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return fail(res, 413, 'Files must be 10 MB or smaller.')
    return fail(res, 400, 'Only one file can be sent at a time.')
  }
  if (error.code === 'UNSUPPORTED_AVATAR_TYPE') return fail(res, 415, error.message)
  if (error.code === 'UNSUPPORTED_FILE_TYPE') return fail(res, 415, error.message)
  if (error.code === 'ENOENT') return fail(res, 404, 'File is unavailable.')
  if (error.code === 11000) return fail(res, 409, 'That record already exists.')
  console.error(error)
  return fail(res, 500, 'Something went wrong. Please try again.')
})

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('Authentication required.'))
    socket.userId = jwt.verify(token, process.env.JWT_SECRET).sub
    return next()
  } catch {
    return next(new Error('Invalid or expired session.'))
  }
})

const online = new Map()
io.on('connection', async (socket) => {
  const userId = socket.userId
  socket.join(`user:${userId}`)
  online.set(userId, (online.get(userId) || 0) + 1)
  if (online.get(userId) === 1) io.emit('presence:update', { userId, online: true })
  socket.emit('presence:snapshot', [...online.keys()])

  socket.on('message:send', async ({ conversationId, text } = {}, acknowledge = () => {}) => {
    try {
      const body = typeof text === 'string' ? text.trim() : ''
      if (!body || body.length > 4000) return acknowledge({ error: 'Message must be between 1 and 4000 characters.' })
      if (!(await isMember(conversationId, userId))) return acknowledge({ error: 'Conversation not found.' })
      const result = await persistMessage(conversationId, userId, body)
      return acknowledge({ message: result })
    } catch (error) {
      console.error(error)
      return acknowledge({ error: error.code === 'CONVERSATION_BLOCKED' ? error.message : 'Message could not be sent. Please try again.' })
    }
  })

  socket.on('typing:update', async ({ conversationId, typing } = {}) => {
    if (!(await isMember(conversationId, userId))) return
    const conversation = await Conversation.findById(conversationId).select('participants blockedBy')
    if (conversation.blockedBy.length) return
    for (const participant of conversation.participants) {
      if (participant.toString() !== userId) {
        io.to(`user:${participant}`).emit('typing:update', { conversationId, userId, typing: Boolean(typing) })
      }
    }
  })

  socket.on('messages:read', async ({ conversationId } = {}) => {
    try {
      if (!validId(conversationId)) return
      const conversation = await Conversation.findOne({ _id: conversationId, participants: userId }).select('participants clearedAt')
      if (!conversation) return
      const cutoff = clearTimestamp(conversation, userId)
      const unread = await Message.find({
        conversation: conversationId,
        sender: { $ne: userId },
        readBy: { $ne: userId },
        ...(cutoff ? { createdAt: { $gt: cutoff } } : {}),
      }).select('_id')
      if (!unread.length) return
      await Message.updateMany({ _id: { $in: unread.map(({ _id }) => _id) } }, { $addToSet: { readBy: userId } })
      const ids = unread.map(({ _id }) => _id.toString())
      for (const participant of conversation.participants) {
        io.to(`user:${participant}`).emit('messages:read', { conversationId, readerId: userId, messageIds: ids })
      }
    } catch (error) {
      console.error(error)
    }
  })

  socket.on('disconnect', async () => {
    const count = (online.get(userId) || 1) - 1
    if (count > 0) online.set(userId, count)
    else {
      online.delete(userId)
      await User.findByIdAndUpdate(userId, { lastSeen: new Date() })
      io.emit('presence:update', { userId, online: false, lastSeen: new Date() })
    }
  })
})

const port = Number(process.env.PORT) || 5001
await mongoose.connect(process.env.MONGODB_URI)
server.listen(port, () => console.log(`Chatterbox API listening on http://localhost:${port}`))
