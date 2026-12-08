import crypto from "node:crypto";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { PERMISSION_SET } from "@/constants/permissions";
import { buildUserAccess } from "@/services/rbac/roles.service";
import {
  createRefreshSession,
  revokeAllRefreshSessions,
} from "@/services/auth/refresh-sessions.service";
import { hashToken } from "@/lib/jwt";
import { issueAuthTokens } from "@/services/auth/auth.service";
import {
  validateCustomerPatch,
  validateRoleInput,
  validateStaffUserInput,
  validateUserPatch,
} from "@/validators/rbac";
import User from "@/models/User";``
import Role from "@/models/Role";
import { authorizeAdminRequest } from "./rbac.helpers";

const STAFF_FIELDS = ["name", "email", "roleId", "isActive"];

function rethrowPrerenderInterruption(error) {
  if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
}

function escapedRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeRole(role, assignedUserCount = 0) {
  return {
    id: role._id.toString(),
    name: role.name,
    description: role.description,
    systemKey: role.systemKey || null,
    isSystem: role.isSystem === true,
    permissions: role.permissions || [],
    assignedUserCount,
  };
}

function serializeCustomer(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function normalizeRolePermissions(permissions) {
  return [...new Set(permissions)].filter((permission) =>
    PERMISSION_SET.has(permission),
  );
}

export async function listRoles(request) {
  try {
    const authorization = await authorizeAdminRequest(request, "roles.view");
    if (authorization.response) return authorization.response;

    await connectDB();
    const roles = await Role.find({ isActive: { $ne: false } })
      .sort({ isSystem: -1, name: 1 })
      .lean();
    const roleIds = roles.map((role) => role._id);
    const assignedCounts = roleIds.length
      ? await User.aggregate([
          { $match: { roleId: { $in: roleIds } } },
          { $group: { _id: "$roleId", count: { $sum: 1 } } },
        ])
      : [];
    const countsByRole = new Map(
      assignedCounts.map((entry) => [entry._id.toString(), entry.count]),
    );

    return jsonSuccess({
      roles: roles.map((role) =>
        serializeRole(role, countsByRole.get(role._id.toString()) || 0),
      ),
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin List Roles Error]:", error);
    return jsonError("Failed to retrieve roles", 500);
  }
}

export async function createRole(request) {
  try {
    const authorization = await authorizeAdminRequest(
      request,
      ["roles.create", "roles.edit"],
      { requireAll: true },
    );
    if (authorization.response) return authorization.response;

    const body = await request.json().catch(() => null);
    const validationError = validateRoleInput(body);
    if (validationError) return jsonError(validationError, 400);

    await connectDB();
    const normalizedName = body.name.trim().toLowerCase();
    const existing = await Role.findOne({ normalizedName }).lean();
    if (existing) return jsonError("A role with that name already exists", 409);

    const role = await Role.create({
      name: body.name.trim(),
      normalizedName,
      description: body.description.trim(),
      permissions: normalizeRolePermissions(body.permissions),
      isSystem: false,
    });

    return jsonSuccess({ role: serializeRole(role) }, 201);
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Create Role Error]:", error);
    if (error.code === 11000) {
      return jsonError("A role with that name already exists", 409);
    }
    return jsonError(error.message || "Failed to create role", 500);
  }
}

export async function updateRole(request, context) {
  try {
    const authorization = await authorizeAdminRequest(request, "roles.edit");
    if (authorization.response) return authorization.response;

    const body = await request.json().catch(() => null);
    const validationError = validateRoleInput(body, { partial: true });
    if (validationError) return jsonError(validationError, 400);
    if (
      !body ||
      Object.keys(body).some(
        (field) => !["name", "description", "permissions"].includes(field),
      )
    ) {
      return jsonError("Request contains unsupported fields", 400);
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid role ID", 400);
    }

    await connectDB();
    const role = await Role.findById(id);
    if (!role || role.isActive === false) {
      return jsonError("Role not found", 404);
    }
    if (role.isSystem) {
      return jsonError("Built-in roles cannot be edited", 403);
    }

    if (Object.hasOwn(body, "name")) {
      const name = body.name.trim();
      const normalizedName = name.toLowerCase();
      const duplicate = await Role.findOne({
        normalizedName,
        _id: { $ne: role._id },
      }).lean();
      if (duplicate) return jsonError("A role with that name already exists", 409);
      role.name = name;
      role.normalizedName = normalizedName;
    }
    if (Object.hasOwn(body, "description")) {
      role.description = body.description.trim();
    }
    if (Object.hasOwn(body, "permissions")) {
      role.permissions = normalizeRolePermissions(body.permissions);
    }

    await role.save();
    const assignedUserCount = await User.countDocuments({ roleId: role._id });
    return jsonSuccess({ role: serializeRole(role, assignedUserCount) });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Update Role Error]:", error);
    if (error.code === 11000) {
      return jsonError("A role with that name already exists", 409);
    }
    return jsonError(error.message || "Failed to update role", 500);
  }
}

export async function deleteRole(request, context) {
  try {
    const authorization = await authorizeAdminRequest(request, "roles.delete");
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid role ID", 400);
    }

    await connectDB();
    const role = await Role.findById(id).lean();
    if (!role || role.isActive === false) {
      return jsonError("Role not found", 404);
    }
    if (role.isSystem) {
      return jsonError("Built-in roles cannot be deleted", 403);
    }
    if (await User.exists({ roleId: role._id })) {
      return jsonError("Reassign all users before deleting this role", 409);
    }
    const reservedRole = await Role.findOneAndUpdate(
      {
        _id: role._id,
        isSystem: false,
        isActive: { $ne: false },
        assignedUserCount: 0,
      },
      { $set: { isActive: false } },
      { new: true },
    );
    if (!reservedRole) {
      return jsonError("Role is assigned or no longer available", 409);
    }
    await Role.deleteOne({ _id: role._id, isActive: false });
    return jsonSuccess({ message: "Role deleted successfully" });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Delete Role Error]:", error);
    return jsonError("Failed to delete role", 500);
  }
}

export async function listStaffUsers(request) {
  try {
    const authorization = await authorizeAdminRequest(request, "users.view");
    if (authorization.response) return authorization.response;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const roleId = searchParams.get("roleId") || "";
    const requestedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const requestedLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;
    const limit =
      Number.isSafeInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(100, requestedLimit)
        : 20;
    const query = { role: "admin" };

    if (search) {
      const searchRegex = new RegExp(escapedRegex(search), "i");
      query.$or = [{ name: searchRegex }, { email: searchRegex }];
    }
    if (roleId === "unassigned") {
      query.roleId = null;
    } else if (roleId) {
      if (!mongoose.Types.ObjectId.isValid(roleId)) {
        return jsonError("Invalid role filter", 400);
      }
      query.roleId = roleId;
    }

    await connectDB();
    const total = await User.countDocuments(query);
    const totalPages = Math.ceil(total / limit) || 1;
    const currentPage = Math.min(page, totalPages);
    const users = await User.find(query)
      .select("-password")
      .populate("roleId", "name systemKey permissions isSystem")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean();

    return jsonSuccess({
      users: await Promise.all(users.map((user) => buildUserAccess(user))),
      pagination: { page: currentPage, limit, total, totalPages },
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin List Staff Error]:", error);
    return jsonError("Failed to retrieve staff users", 500);
  }
}

export async function createStaffUser(request) {
  try {
    const authorization = await authorizeAdminRequest(
      request,
      ["users.create", "roles.assign"],
      { requireAll: true },
    );
    if (authorization.response) return authorization.response;

    const body = await request.json().catch(() => null);
    const validationError = validateStaffUserInput(body);
    if (validationError) return jsonError(validationError, 400);

    if (!mongoose.Types.ObjectId.isValid(body.roleId)) {
      return jsonError("Invalid staff role", 400);
    }

    await connectDB();
    const role = await Role.findById(body.roleId).lean();
    if (!role) return jsonError("Staff role not found", 404);
    if (role.systemKey === "super_admin") {
      return jsonError(
        "Super Admin access can only be assigned by the one-time bootstrap",
        403,
      );
    }

    const email = body.email.trim().toLowerCase();
    if (await User.exists({ email })) {
      return jsonError("An account with this email already exists", 409);
    }

    const reservedRole = await Role.findOneAndUpdate(
      {
        _id: role._id,
        isActive: { $ne: false },
        systemKey: { $ne: "super_admin" },
      },
      { $inc: { assignedUserCount: 1 } },
      { new: true },
    );
    if (!reservedRole) return jsonError("Staff role is no longer available", 409);

    const temporaryPassword = crypto.randomBytes(18).toString("base64url");
    let user;
    try {
      user = await User.create({
        name: body.name.trim(),
        email,
        password: temporaryPassword,
        role: "admin",
        roleId: reservedRole._id,
        isActive: true,
        mustChangePassword: true,
      });
    } catch (error) {
      await Role.updateOne(
        { _id: reservedRole._id, assignedUserCount: { $gt: 0 } },
        { $inc: { assignedUserCount: -1 } },
      );
      throw error;
    }

    return jsonSuccess(
      {
        user: await buildUserAccess(user),
        temporaryPassword,
      },
      201,
    );
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Create Staff Error]:", error);
    if (error.code === 11000) {
      return jsonError("An account with this email already exists", 409);
    }
    return jsonError(error.message || "Failed to create staff user", 500);
  }
}

export async function updateStaffUser(request, context) {
  try {
    const body = await request.json().catch(() => null);
    const validationError = validateUserPatch(body, STAFF_FIELDS);
    if (validationError) return jsonError(validationError, 400);

    const permissions = [];
    if (Object.hasOwn(body, "name") || Object.hasOwn(body, "email")) {
      permissions.push("users.edit");
    }
    if (Object.hasOwn(body, "roleId")) permissions.push("roles.assign");
    if (Object.hasOwn(body, "isActive")) permissions.push("users.deactivate");
    const authorization = await authorizeAdminRequest(request, permissions, {
      requireAll: true,
    });
    if (authorization.response) return authorization.response;

    if (
      Object.hasOwn(body, "name") &&
      (typeof body.name !== "string" ||
        body.name.trim().length < 2 ||
        body.name.trim().length > 60)
    ) {
      return jsonError("Name must be between 2 and 60 characters", 400);
    }
    if (
      Object.hasOwn(body, "email") &&
      (typeof body.email !== "string" ||
        !/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(
          body.email.trim().toLowerCase(),
        ))
    ) {
      return jsonError("A valid email address is required", 400);
    }
    if (Object.hasOwn(body, "isActive") && typeof body.isActive !== "boolean") {
      return jsonError("isActive must be a boolean", 400);
    }
    if (
      Object.hasOwn(body, "roleId") &&
      body.roleId !== null &&
      (typeof body.roleId !== "string" ||
        !mongoose.Types.ObjectId.isValid(body.roleId))
    ) {
      return jsonError("Invalid staff role", 400);
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid user ID", 400);
    }

    await connectDB();
    const user = await User.findOne({ _id: id, role: "admin" });
    if (!user) return jsonError("Staff user not found", 404);

    const currentAccess = await buildUserAccess(user);
    if (
      currentAccess.isSuperAdmin &&
      (Object.hasOwn(body, "roleId") || body.isActive === false)
    ) {
      return jsonError(
        "Super Admin assignment and activation are protected by the bootstrap safeguard",
        409,
      );
    }
    if (
      currentAccess.isSuperAdmin &&
      Object.hasOwn(body, "email") &&
      body.email.trim().toLowerCase() !== user.email
    ) {
      return jsonError(
        "Super Admin email address is protected by the bootstrap safeguard",
        409,
      );
    }
    if (
      authorization.user.id === user._id.toString() &&
      (Object.hasOwn(body, "roleId") || body.isActive === false)
    ) {
      return jsonError("You cannot revoke your own active staff access", 409);
    }

    const previousRoleId = user.roleId?.toString() || null;
    let reservedRoleId = null;
    const roleIsChanging =
      Object.hasOwn(body, "roleId") &&
      (body.roleId ? body.roleId !== previousRoleId : previousRoleId !== null);
    if (roleIsChanging && body.roleId) {
      const reservedRole = await Role.findOneAndUpdate(
        {
          _id: body.roleId,
          isActive: { $ne: false },
          systemKey: { $ne: "super_admin" },
        },
        { $inc: { assignedUserCount: 1 } },
        { new: true },
      );
      if (!reservedRole) return jsonError("Staff role is no longer available", 404);
      reservedRoleId = reservedRole._id;
    }

    try {
      if (Object.hasOwn(body, "name")) user.name = body.name.trim();
      if (Object.hasOwn(body, "email") && !currentAccess.isSuperAdmin) {
        user.email = body.email.trim().toLowerCase();
      }
      if (Object.hasOwn(body, "isActive")) user.isActive = body.isActive;
      if (roleIsChanging) {
        user.roleId = body.roleId ? reservedRoleId : null;
      }
      await user.save();
    } catch (error) {
      if (reservedRoleId) {
        await Role.updateOne(
          { _id: reservedRoleId, assignedUserCount: { $gt: 0 } },
          { $inc: { assignedUserCount: -1 } },
        );
      }
      throw error;
    }

    if (roleIsChanging && previousRoleId) {
      await Role.updateOne(
        {
          _id: previousRoleId,
          assignedUserCount: { $gt: 0 },
        },
        { $inc: { assignedUserCount: -1 } },
      );
    }
    if (user.isActive === false) {
      await revokeAllRefreshSessions(user._id);
    }

    return jsonSuccess({ user: await buildUserAccess(user) });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Update Staff Error]:", error);
    if (error.code === 11000) {
      return jsonError("An account with this email already exists", 409);
    }
    return jsonError(error.message || "Failed to update staff user", 500);
  }
}

export async function resetStaffTemporaryPassword(request, context) {
  try {
    const authorization = await authorizeAdminRequest(request, "users.edit");
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid user ID", 400);
    }

    await connectDB();
    const user = await User.findOne({ _id: id, role: "admin" });
    if (!user) return jsonError("Staff user not found", 404);
    const access = await buildUserAccess(user);
    if (access.isSuperAdmin) {
      return jsonError("Super Admin credentials cannot be reset here", 403);
    }

    const temporaryPassword = crypto.randomBytes(18).toString("base64url");
    user.password = temporaryPassword;
    user.mustChangePassword = true;
    await user.save();
    await revokeAllRefreshSessions(user._id);

    return jsonSuccess({ temporaryPassword });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Reset Staff Password Error]:", error);
    return jsonError("Failed to reset staff password", 500);
  }
}

export async function listCustomers(request) {
  try {
    const authorization = await authorizeAdminRequest(request, "customers.view");
    if (authorization.response) return authorization.response;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(searchParams.get("limit") || "20", 10)),
    );
    const query = { role: "customer" };
    if (search) {
      const searchRegex = new RegExp(escapedRegex(search), "i");
      query.$or = [{ name: searchRegex }, { email: searchRegex }];
    }

    await connectDB();
    const [customers, total] = await Promise.all([
      User.find(query)
        .select("name email createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    return jsonSuccess({
      customers: customers.map(serializeCustomer),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin List Customers Error]:", error);
    return jsonError("Failed to retrieve customers", 500);
  }
}

export async function updateCustomer(request, context) {
  try {
    const body = await request.json().catch(() => null);
    const validationError = validateCustomerPatch(body);
    if (validationError) return jsonError(validationError, 400);

    const authorization = await authorizeAdminRequest(request, "customers.edit");
    if (authorization.response) return authorization.response;

    if (
      Object.hasOwn(body, "name") &&
      (typeof body.name !== "string" ||
        body.name.trim().length < 2 ||
        body.name.trim().length > 60)
    ) {
      return jsonError("Name must be between 2 and 60 characters", 400);
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid customer ID", 400);
    }

    await connectDB();
    const customer = await User.findOne({ _id: id, role: "customer" });
    if (!customer) return jsonError("Customer not found", 404);
    if (Object.hasOwn(body, "name")) customer.name = body.name.trim();
    await customer.save();
    return jsonSuccess({ customer: serializeCustomer(customer) });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Update Customer Error]:", error);
    return jsonError(error.message || "Failed to update customer", 500);
  }
}
