export const ERROR_MESSAGES = {
  GOOGLE_AUTH_SERVER_ERROR:
    "Server error during Google authentication. Please try again later.",
  GOOGLE_TOKEN_INVALID: "Google sign-in could not be verified. Please try again.",
  GITHUB_TOKEN_INVALID: "GitHub sign-in could not be verified. Please try again.",
  GITHUB_NO_VERIFIED_EMAIL:
    "Your GitHub account has no verified email address. Please verify one on GitHub and try again.",
  USER_EXISTS: "This account already exists. Please log in with",
  EMAIL_TAKEN: "An account with this email already exists. Please log in instead.",
  USER_UNKNOWN_ERROR: "An unexpected error occurred while fetching user info.",
  USER_UNAUTHORIZED: "Unauthorized request. Please log in again.",
  SURVEY_UPDATE_ERROR:
    "An error occurred while updating survey data. Please try again.",
  REGISTRATION_FAILED: "Registration failed. Please try again later.",
  USER_CREATION_ERROR:
    "An error occurred while creating your account. Please try again.",
  USER_LOGIN_ERROR:
    "An error occurred while logging in to your account. Please try again.",
  USER_NOT_FOUND: "User doesn't exist. Please register",
  INVALID_CREDENTIALS: "Invalid email or password.",
  INVALID_EMAIL: "Please enter a valid email address.",
  INVALID_NAME: "Please enter your name (up to 60 characters).",
  INVALID_PASSWORD: "Invalid password",
  CURRENT_PASSWORD_WRONG: "Your current password is incorrect.",
  PASSWORD_NOT_AVAILABLE:
    "Your account uses Google or GitHub sign-in, so it has no password to change.",
  AUTH_REQUEST_ERROR: "Too many attempts. Please try again in a few minutes.",
  GITHUB_AUTH_SERVER_ERROR:
    "Server error during Github authentication. Please try again later.",
  UNAUTHORIZED: "Unauthorized: No token provided",
  INVALID_TOKEN: "Your session has expired. Please log in again.",
  OTP_REQUEST_ERROR: "Too many reset requests. Please try again later.",
  OTP_VERIFY_LIMIT: "Too many attempts. Please request a new code later.",
  FAIL_TO_SEND_OTP: "Failed to send the reset code. Please try again later.",
  OTP_INVALID: "The code is invalid or has expired. Please request a new one.",
  INTERNAL_SERVER_ERROR: "Internal Server Error",
  CHAT_HISTORY_ERROR: "An error occurred while getting your chats",
  CHAT_RESPONSE_ERROR: "An error occurred while generating your response",
  AI_BUSY: "Our AI tutor is busy right now. Please try again in a minute.",
  TOO_MANY_MESSAGES: "You're sending messages too quickly. Please wait a moment.",
  MESSAGE_REQUIRED: "Please type a message (up to 1000 characters).",
  INVALID_MODE: "A valid learning mode is required.",
  LOGOUT_ERROR: "Failed to logout user",
  DELETE_USER_ERROR: "Failed to delete user",
  UPDATE_USER_ERROR: "Failed to update user",
  CONVERSATION_NOT_FOUND: "Conversation not found",
  TRANSLATION_LANGUAGE_MISSING:
    "Please choose a translation language in Account → Settings first.",
  CONTACT_REQUEST_ERROR: "Failed to submit support request. Please try again.",
  CONTACT_EMAIL_ERROR:
    "Your request was saved, but we couldn't send the confirmation email.",
  SUPPORT_LIMIT: "You've sent several support requests. Please wait before sending another.",
  CONTACT_REQUEST_MISSING_FIELDS:
    "Subject and problem description are required.",
  PAYMENT_NOT_CONFIGURED: "Payments are not configured on the server.",
  PAYMENT_INVALID: "Payment verification failed.",
  PAYMENT_ORDER_UNKNOWN: "This payment order was not found or has expired.",
  VOICE_PAID_ONLY: "Voice choice is a paid feature",
  INVALID_VOICE: "Please choose a valid voice from the catalog.",
  INVALID_SPEED: "Please choose a valid playback speed (0.8 to 1.2).",
  INVALID_CHARACTER_VOICES: "characterVoices must be a boolean.",
  GUEST_ACTION_BLOCKED: "Create a free account to use this",
  GUEST_BUSY: "Guest access is busy, please sign up",
  GUEST_ONLY: "Only guest accounts can be upgraded here.",
};

export const SUCCESS_MESSAGES = {
  GOOGLE_LOGIN_SUCCESS: "You have successfully logged in with Google!",
  GITHUB_LOGIN_SUCCESS: "You have successfully logged in with Github!",
  REGISTER_SUCCESS: "You have registered successfully!",
  SURVEY_COMPLETED_SUCCESS: "Survey completed successfully!",
  LOGIN_SUCCESS: "You have successfully logged in",
  USER_RETRIEVED: "User information retrieved successfully",
  OTP_SENT_TO_MAIL:
    "If an account exists for this email, a reset code has been sent.",
  PASSWORD_RESET: "Password reset successfully.",
  INITIALBOTMESSAGE: "Chat history initialized with a welcome message.",
  OLDER_MESSAGE: "Chat history retrieved successfully.",
  CHAT_RESPONSE: "Chat response generated successfully",
  LOGGED_OUT: "Logged out. See you soon!",
  DELETE_USER: "Account deleted. We're sorry to see you go.",
  PROFILE_UPDATE: "User profile updated successfully.",
  CHARACTERS_RETRIEVED: "Characters retrieved successfully",
  DEBATES_RETRIEVED: "Debates retrieved successfully",
  ROLEPLAYS_RETRIEVED: "Roleplays retrieved successfully",
  TRANSLATION_COMPLETED: "Translation completed successfully.",
  FEEDBACK_AND_CORRECTION_SUCCESS:
    "Feedback and correction generated successfully",
  CONTACT_REQUEST_SUCCESS:
    "Support request submitted successfully. We'll get back to you soon!",
  VOICE_UPDATED: "Voice updated",
};
