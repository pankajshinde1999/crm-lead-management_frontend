export const ROLES = {
  ADMIN: 'ADMIN',
  CUSTOMER_LEVEL_1: 'CUSTOMER_LEVEL_1',
  CUSTOMER_LEVEL_2: 'CUSTOMER_LEVEL_2',
  CUSTOMER_LEVEL_3: 'CUSTOMER_LEVEL_3',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const CUSTOMER_ROLES: readonly UserRole[] = [
  ROLES.CUSTOMER_LEVEL_1,
  ROLES.CUSTOMER_LEVEL_2,
  ROLES.CUSTOMER_LEVEL_3,
];
