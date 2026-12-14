import { defineApp } from "convex/server";
import { v } from "convex/values";
import auth from "@convex-dev/auth/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";
import authUsername from "@convex-dev/auth/components/username/convex.config.js";

const app = defineApp({
  env: {
    // Optional Expo push access token (only needed if "enhanced push security"
    // is enabled on the Expo project).
    EXPO_ACCESS_TOKEN: v.optional(v.string()),
  },
});

// Core sessions + the username/password sign-in method. The app signs users in
// with their email address as the "username" (see convex/auth.ts).
app.use(auth);
app.use(authPassword);
app.use(authUsername);

export default app;
