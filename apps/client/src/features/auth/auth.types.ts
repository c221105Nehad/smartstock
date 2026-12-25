export type BusinessRole = "owner" | "manager" | "employee";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
}

export interface BusinessMembership {
  businessId: string;
  businessName: string;
  currency: string;
  role: BusinessRole;
}

export interface CurrentUserResponse {
  success: boolean;
  user: AuthUser;
  businesses: BusinessMembership[];
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  businessName: string;
  fullName: string;
  email: string;
  password: string;
}
