// backend/middleware/authMiddleware.js
// Protects routes by verifying the JWT sent in the Authorization header.
// Usage in a route file:
//   router.get('/profile', verifyToken, someController.getProfile);
//   router.get('/admin/stuff', verifyToken, requireRole('ADMIN'), someController.x);

const { verifyToken: verifyJwt } = require('../utils/jwtHelper');

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization; // expected: "Bearer <token>"

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyJwt(token); // { userId, role, iat, exp }
    req.user = decoded; // attach to request for downstream handlers
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Restricts a route to one or more roles.
// requireRole('ADMIN')  or  requireRole('DRIVER', 'ADMIN')
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to access this resource' });
    }
    next();
  };
}

// For routes that behave differently for guests vs logged-in users
// (e.g. ShareBot chat works for anyone, but gives account-aware answers
// if logged in). Never rejects the request - just sets req.user to null
// if there's no valid token, instead of the token being required.
function optionalVerifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = verifyJwt(token);
  } catch (err) {
    req.user = null;
  }
  next();
}

module.exports = { verifyToken, requireRole, optionalVerifyToken };