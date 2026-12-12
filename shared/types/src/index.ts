export type AuthProvider = 'local' | 'google';

export interface User {
  id: string;
  name: string;
  email: string;
  provider: AuthProvider;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type AuthUser = User;

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleAuthRequest {
  idToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  /** 6-digit code sent to the user's email. */
  code: string;
  newPassword: string;
}

export interface MessageResponse {
  message: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: ApiError;
}
