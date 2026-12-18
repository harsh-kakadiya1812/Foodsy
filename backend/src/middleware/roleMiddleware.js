/**
 * Restrict route access to users whose role is included in the allowed list.
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Forbidden: role '${req.user.role}' is not allowed to access this resource`,
      });
    }

    next();
  };
};

module.exports = authorizeRoles;
