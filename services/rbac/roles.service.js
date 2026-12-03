import Role from "../../models/Role.js";
import {
  ALL_PERMISSIONS,
  BUILT_IN_ROLES,
} from "../../constants/permissions.js";

export async function seedBuiltInRoles() {
  const roles = [];

  for (const definition of BUILT_IN_ROLES) {
    const role = await Role.findOneAndUpdate( 
      { systemKey: definition.systemKey },
      {
        $set: {
          name: definition.name,
          normalizedName: definition.name.toLowerCase(),
          description: definition.description,
          permissions: definition.permissions,
          isActive: true,
        },
        $setOnInsert: {
          systemKey: definition.systemKey,
          isSystem: true,
          assignedUserCount: 0,
        },
      },
      { upsert: true, new: true, runValidators: true },
    ).lean();
    roles.push(role);
  }

  return roles;
}

export async function buildUserAccess(user) {
  const populatedRole =
    user.roleId && typeof user.roleId === "object" && user.roleId.name
      ? user.roleId
      : null;
  const role = populatedRole ||
    (user.roleId ? await Role.findById(user.roleId).lean() : null);
  const isRoleActive = role?.isActive !== false;
  const isStaff = user.role === "admin";
  const isSuperAdmin =
    isStaff && isRoleActive && role?.systemKey === "super_admin";

  return {
    id: user._id.toString(),
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role || "customer",
    roleId: role?._id.toString() || null,
    assignedRole: role
      ? {
          id: role._id.toString(),
          name: role.name,
          systemKey: role.systemKey,
        }
      : null,
    permissions: !isStaff || !isRoleActive
      ? []
      : isSuperAdmin
        ? [...ALL_PERMISSIONS]
        : role?.permissions || [],
    isSuperAdmin,
    isActive: user.isActive !== false,
    mustChangePassword: user.mustChangePassword === true,
    createdAt: user.createdAt,
  };
}
