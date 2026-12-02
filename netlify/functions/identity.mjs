export default {
  userSignup(event) {
    const metadata = event.user.appMetadata ?? {};
    const roles = Array.isArray(metadata.roles) ? metadata.roles : [];
    // An invitation may already have assigned a class role.
    if (roles.includes('admin') || roles.includes('student')) return;
    return {
      user: {
        ...event.user,
        appMetadata: {
          ...metadata,
          roles: [...roles, 'student'],
        },
      },
    };
  },
};
