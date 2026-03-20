import Post from '../models/Post.js';
import { IS_DEMO } from '../config.js';
import { getIO } from '../socket.js';

const VALID_SIZES = new Set(['large', 'medium', 'small']);

function normalizeSize(value, fallback = 'medium') {
  if (typeof value === 'string') {
    const lower = value.toLowerCase();
    if (VALID_SIZES.has(lower)) return lower;
  }
  return fallback;
}

function toBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(v)) return true;
    if (['0', 'false', 'no', 'off'].includes(v)) return false;
  }
  return fallback;
}

function toDate(value) {
  if (value == null || value === '') return undefined;
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return undefined;
    return d;
  } catch {
    return undefined;
  }
}

function getClientIp(req) {
  try {
    const xf = (req.headers['x-forwarded-for'] || '').toString();
    if (xf) {
      const first = xf.split(',')[0].trim();
      if (first) return first;
    }
    const cip = (req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || '').toString();
    if (cip) return cip;
    const ra = (req.socket && req.socket.remoteAddress) || req.ip;
    return typeof ra === 'string' ? ra : '';
  } catch {
    return '';
  }
}

// Almacenamiento en memoria para modo demo
let demoPosts = [
  {
    _id: 'p1',
    title: 'Bienvenido al blog (Demo)',
    content: 'Estás corriendo el modo demo sin base de datos.',
    filePath: undefined,
    image: undefined,
    video: undefined,
    createdAt: new Date().toISOString(),
    urgent: false,
    expiresAt: undefined,
    views: 3,
    likes: 1,
    likedBy: ['demo-admin'],
    size: 'medium',
    userId: 'demo-admin',
  },
];

export async function getPosts(_req, res) {
  try {
    if (IS_DEMO) {
      const now = Date.now();
      const filtered = demoPosts.filter((p) => !p.expiresAt || new Date(p.expiresAt).getTime() > now);
      const sorted = [...filtered].sort((a, b) => {
        const ua = a.urgent ? 1 : 0;
        const ub = b.urgent ? 1 : 0;
        if (ua !== ub) return ub - ua; // urgentes primero
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      // No exponer likedIps en API
      const sanitized = sorted.map(({ likedIps, ...rest }) => rest);
      return res.json(sanitized);
    }
    const posts = await Post.find({
      $or: [
        { expiresAt: null },
        { expiresAt: { $exists: false } },
        { expiresAt: { $gt: new Date() } },
      ],
    }).select('-likedIps').populate('userId', 'email').sort({ urgent: -1, createdAt: -1 });
    return res.json(posts);
  } catch (err) {
    console.error('getPosts error:', err);
    return res.status(500).json({ message: 'Error al obtener publicaciones' });
  }
}

export async function getPostById(req, res) {
  try {
    const { id } = req.params;
    if (IS_DEMO) {
      const post = demoPosts.find((p) => String(p._id) === String(id));
      if (!post) return res.status(404).json({ message: 'Publicación no encontrada' });
      const { likedIps, ...rest } = post;
      return res.json(rest);
    }
    const post = await Post.findById(id).select('-likedIps').populate('userId', 'email');
    if (!post) return res.status(404).json({ message: 'Publicación no encontrada' });
    return res.json(post);
  } catch (err) {
    console.error('getPostById error:', err);
    return res.status(500).json({ message: 'Error al obtener publicación' });
  }
}

export async function createPost(req, res) {
  try {
    const currentUser = req.user;
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'editor')) {
      return res.status(403).json({ message: 'No autorizado' });
    }

    const { title, content } = req.body ?? {};
    const size = normalizeSize(req.body?.size);
    if (!title || !content) {
      return res.status(400).json({ message: 'title y content son requeridos' });
    }

    let image;
    let video;
    let filePath;
    const file = req.file;
    if (file) {
      const isImage = file.mimetype?.startsWith('image');
      const isVideo = file.mimetype?.startsWith('video');
      const relPath = `/uploads/${file.filename}`;
      if (isImage) image = relPath;
      else if (isVideo) video = relPath;
      // Guardar ruta relativa accesible desde el navegador
      filePath = relPath;
    }

    if (IS_DEMO) {
      const newPost = {
        _id: `p${Date.now()}`,
        title,
        content,
        image,
        video,
        filePath,
        size,
        urgent: toBoolean(req.body?.urgent, false),
        expiresAt: toDate(req.body?.expiresAt)?.toISOString(),
        userId: 'demo-admin',
        createdAt: new Date().toISOString(),
        views: 0,
        likes: 0,
        likedBy: [],
      };
      demoPosts.unshift(newPost);
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] Usuario demo-admin publicó ${title}`);
      try { getIO().emit('posts:created', newPost); } catch {}
      return res.status(201).json(newPost);
    }

    const post = await Post.create({
      title,
      content,
      image,
      video,
      filePath,
      size,
      urgent: toBoolean(req.body?.urgent, false),
      expiresAt: toDate(req.body?.expiresAt),
      userId: currentUser._id,
      createdAt: new Date(),
      likedBy: [],
    });
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] Usuario ${currentUser._id} publicó ${post.title}`);

    try { getIO().emit('posts:created', post); } catch {}
    return res.status(201).json(post);
  } catch (err) {
    console.error('createPost error:', err);
    return res.status(500).json({ message: 'Error al crear la publicación' });
  }
}

export async function updatePost(req, res) {
  try {
    const currentUser = req.user;
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'editor')) {
      return res.status(403).json({ message: 'No autorizado' });
    }

    const { id } = req.params;
    const { title, content } = req.body ?? {};
    const normalizedSize = normalizeSize(req.body?.size, null);

    const update = {};
    if (typeof title === 'string') update.title = title;
    if (typeof content === 'string') update.content = content;
    if (normalizedSize) update.size = normalizedSize;
    if ('urgent' in (req.body || {})) update.urgent = toBoolean(req.body?.urgent);
    if ('expiresAt' in (req.body || {})) update.expiresAt = toDate(req.body?.expiresAt);

    const file = req.file;
    if (file) {
      const isImage = file.mimetype?.startsWith('image');
      const isVideo = file.mimetype?.startsWith('video');
      const relPath = `/uploads/${file.filename}`;
      if (isImage) {
        update.image = relPath;
        update.video = undefined;
      } else if (isVideo) {
        update.video = relPath;
        update.image = undefined;
      }
      // Actualizar filePath con ruta relativa accesible
      update.filePath = relPath;
    }

    if (IS_DEMO) {
      const idx = demoPosts.findIndex((p) => String(p._id) === String(id));
      if (idx === -1) return res.status(404).json({ message: 'Publicación no encontrada' });
      demoPosts[idx] = { ...demoPosts[idx], ...update };
      try { getIO().emit('posts:updated', demoPosts[idx]); } catch {}
      return res.json(demoPosts[idx]);
    }

    const updated = await Post.findByIdAndUpdate(id, update, { new: true });
    if (!updated) return res.status(404).json({ message: 'Publicación no encontrada' });
    try { getIO().emit('posts:updated', updated); } catch {}
    return res.json(updated);
  } catch (err) {
    console.error('updatePost error:', err);
    return res.status(500).json({ message: 'Error al actualizar la publicación' });
  }
}

export async function deletePost(req, res) {
  try {
    const currentUser = req.user;
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'editor')) {
      return res.status(403).json({ message: 'No autorizado' });
    }

    const { id } = req.params;
    if (IS_DEMO) {
      const before = demoPosts.length;
      demoPosts = demoPosts.filter((p) => String(p._id) !== String(id));
      if (demoPosts.length === before) return res.status(404).json({ message: 'Publicación no encontrada' });
      try { getIO().emit('posts:deleted', { id }); } catch {}
      return res.json({ message: 'Publicación eliminada' });
    }

    const deleted = await Post.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Publicación no encontrada' });
    try { getIO().emit('posts:deleted', { id }); } catch {}
    return res.json({ message: 'Publicación eliminada' });
  } catch (err) {
    console.error('deletePost error:', err);
    return res.status(500).json({ message: 'Error al eliminar la publicación' });
  }
}

export async function incrementViews(req, res) {
  try {
    const { id } = req.params;
    if (IS_DEMO) {
      const p = demoPosts.find((x) => String(x._id) === String(id));
      if (!p) return res.status(404).json({ message: 'Publicación no encontrada' });
      p.views = (p.views || 0) + 1;
      try { getIO().emit('posts:views', { id: p._id, views: p.views }); } catch {}
      return res.json({ id: p._id, views: p.views });
    }
    const updated = await Post.findByIdAndUpdate(id, { $inc: { views: 1 } }, { new: true });
    if (!updated) return res.status(404).json({ message: 'Publicación no encontrada' });
    try { getIO().emit('posts:views', { id: updated._id, views: updated.views }); } catch {}
    return res.json({ id: updated._id, views: updated.views });
  } catch (err) {
    console.error('incrementViews error:', err);
    return res.status(500).json({ message: 'Error al incrementar vistas' });
  }
}

export async function incrementLikes(req, res) {
  try {
    const currentUser = req.user;
    if (!currentUser || !currentUser._id) {
      return res.status(401).json({ message: 'Debes iniciar sesión para dar like' });
    }
    const { id } = req.params;
    const userId = String(currentUser._id);
    if (IS_DEMO) {
      const p = demoPosts.find((x) => String(x._id) === String(id));
      if (!p) return res.status(404).json({ message: 'Publicación no encontrada' });
      if (!Array.isArray(p.likedBy)) {
        p.likedBy = [];
      }
      if (p.likedBy.some((entry) => String(entry) === userId)) {
        return res.status(409).json({ message: 'Ya le diste like a esta publicación' });
      }
      p.likedBy.push(userId);
      p.likes = p.likedBy.length;
      const payload = { id: p._id, likes: p.likes, likedBy: [...p.likedBy] };
      try { getIO().emit('posts:likes', payload); } catch {}
      return res.json(payload);
    }
    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Publicación no encontrada' });
    }

    const likedBy = Array.isArray(post.likedBy) ? post.likedBy : [];
    if (likedBy.some((entry) => String(entry) === userId)) {
      return res.status(409).json({ message: 'Ya le diste like a esta publicación' });
    }

    likedBy.push(currentUser._id);
    post.likedBy = likedBy;
    post.likes = likedBy.length;
    await post.save();

    const responsePayload = {
      id: post._id,
      likes: post.likes,
      likedBy: likedBy.map((entry) => String(entry)),
    };
    try { getIO().emit('posts:likes', responsePayload); } catch {}
    return res.json(responsePayload);
  } catch (err) {
    console.error('incrementLikes error:', err);
    return res.status(500).json({ message: 'Error al incrementar likes' });
  }
}

// Variante con actualización atómica para garantizar 1 like por usuario
export async function incrementLikesOnce(req, res) {
  try {
    const { id } = req.params;
    const ip = getClientIp(req);
    if (!ip) {
      return res.status(400).json({ message: 'No se pudo determinar IP del cliente' });
    }

    if (IS_DEMO) {
      const p = demoPosts.find((x) => String(x._id) === String(id));
      if (!p) return res.status(404).json({ message: 'Publicación no encontrada' });
      if (!Array.isArray(p.likedIps)) { p.likedIps = []; }
      if (p.likedIps.includes(ip)) {
        return res.status(409).json({ message: 'Ya registraste un like a esta publicación' });
      }
      p.likedIps.push(ip);
      p.likes = p.likedIps.length;
      const payload = { id: p._id, likes: p.likes };
      try { getIO().emit('posts:likes', payload); } catch {}
      return res.json(payload);
    }

    // Producción: 1 like por IP
    // Intentar actualizar atomícamente si aún no contiene la IP
    const post = await Post.findOneAndUpdate(
      { _id: id, likedIps: { $ne: ip } },
      [
        { $set: { likedIps: { $setUnion: ['$likedIps', [ip]] } } },
        { $set: { likes: { $size: '$likedIps' } } },
      ],
      { new: true }
    );
    if (!post) {
      // Diferenciar entre ya-liked (409) y no existe (404)
      const exists = await Post.exists({ _id: id });
      if (!exists) return res.status(404).json({ message: 'Publicación no encontrada' });
      return res.status(409).json({ message: 'Ya registraste un like a esta publicación' });
    }

    const responsePayload = { id: post._id, likes: post.likes || 0 };
    try { getIO().emit('posts:likes', responsePayload); } catch {}
    return res.json(responsePayload);
  } catch (err) {
    console.error('incrementLikesOnce error:', err);
    return res.status(500).json({ message: 'Error al incrementar likes' });
  }
}
