export const permissionIds = [
  "organization.read", "organization.manage", "branch.read", "branch.manage", "staff.read", "staff.manage",
  "roles.read", "roles.manage", "content.read", "content.manage", "media.read", "media.manage", "media.review",
  "visual-studio.use", "activity.read", "audit.read", "compliance.read", "compliance.manage", "compliance.review", "compliance.audit.read", "notification.read", "reporting.read",
  "product-information.read", "product-information.manage", "product-information.review", "inventory.read", "inventory.manage",
  "hero-carousel.read", "hero-carousel.manage", "hero-carousel.review", "hero-carousel.publish", "simulation.checkout", "simulation.orders.read", "simulation.payments.review", "simulation.delivery.manage",
] as const;
export type PermissionId = typeof permissionIds[number];

export interface LocalPrincipal {
  readonly identityId: string;
  readonly username: string;
  readonly displayName: string;
  readonly staffId: string | null;
  readonly roleIds: readonly string[];
  readonly branchIds: readonly string[];
  readonly permissions: readonly PermissionId[];
}

export function can(principal: LocalPrincipal, permission: PermissionId): boolean {
  return principal.permissions.includes(permission);
}

export function hasHeadOfficeScope(principal: LocalPrincipal): boolean {
  return principal.roleIds.some((role) => ["head-office-administrator", "head-office-reviewer", "read-only-auditor"].includes(role));
}
