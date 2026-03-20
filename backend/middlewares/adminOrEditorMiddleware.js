export function requireAdminOrEditor(req, res, next) {
  const user = req.user;
  if (!user || (user.role !== 'admin' && user.role !== 'editor')) {
    return res.status(403).json({ message: 'No autorizado' });
  }
  next();
}
