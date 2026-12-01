export default {
  userSignup(event) {
    // Invitations may already carry an administrator-assigned role.
    if (event.user.appMetadata?.roles?.length) return;
    return {
      user: {
        ...event.user,
        appMetadata: {
          ...(event.user.appMetadata || {}),
          roles: ['student'],
        },
      },
    };
  },
};
