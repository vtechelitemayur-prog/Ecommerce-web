"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { PERMISSION_GROUPS } from "@/constants/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  FormField,
  Input,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { ConfirmDialog, EmptyState, ErrorState } from "@/components/feedback";
import { FormActions } from "@/components/forms";

const EMPTY_FORM = { name: "", description: "", permissions: [] };

export default function AdminRolesClient() {
  const { authFetch, hasPermission } = useAuth();
  const { showToast } = useCart();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState(null);
  const [deletingRole, setDeletingRole] = useState(false);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authFetch("/api/admin/roles");
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not load roles");
      }
      setRoles(data.roles || []);
    } catch (loadError) {
      const message = loadError.message || "Could not load roles";
      setError(message);
      showToast(message, "error", "Error");
    } finally {
      setLoading(false);
    }
  }, [authFetch, showToast]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const openCreate = () => {
    setEditingRole(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (role) => {
    setEditingRole(role);
    setForm({
      name: role.name,
      description: role.description || "",
      permissions: role.permissions || [],
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingRole(null);
  };

  const togglePermission = (permission) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  };

  const saveRole = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await authFetch(
        editingRole
          ? `/api/admin/roles/${editingRole.id}`
          : "/api/admin/roles",
        {
          method: editingRole ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not save role");
      }
      showToast(editingRole ? "Role updated" : "Role created", "success");
      setFormOpen(false);
      setEditingRole(null);
      await loadRoles();
    } catch (saveError) {
      showToast(saveError.message || "Could not save role", "error", "Error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteRole = async () => {
    if (!roleToDelete) return;
    setDeletingRole(true);
    try {
      const response = await authFetch(`/api/admin/roles/${roleToDelete.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not delete role");
      }
      showToast("Role deleted", "success");
      setRoleToDelete(null);
      await loadRoles();
    } catch (deleteError) {
      showToast(deleteError.message || "Could not delete role", "error", "Error");
    } finally {
      setDeletingRole(false);
    }
  };

  const canCreate = hasPermission("roles.create") && hasPermission("roles.edit");

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs sm:text-sm text-[#77796D]">
          Assign only the permissions each staff role needs.
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadRoles}
            disabled={loading}
            leftIcon={
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            }
          >
            Refresh
          </Button>
          {canCreate && (
            <Button
              type="button"
              size="sm"
              onClick={openCreate}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Create role
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load roles"
          description={error}
          action={
            <Button type="button" variant="outline" onClick={loadRoles}>
              Try again
            </Button>
          }
        />
      ) : roles.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-6 h-6" />}
          title="No roles configured"
          description="Create a custom role to grant staff scoped permissions."
          action={
            canCreate ? (
              <Button type="button" onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
                Create role
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {roles.map((role) => (
            <Card key={role.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#606B45]" />
                      <h2 className="font-semibold text-[#292D22] font-heading">
                        {role.name}
                      </h2>
                      {role.isSystem && (
                        <Badge variant="neutral" size="xs">
                          Built-in
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-[#77796D]">
                      {role.description || "No description"}
                    </p>
                    <p className="text-xs font-medium text-[#606B45] pt-0.5">
                      {role.assignedUserCount} assigned staff •{" "}
                      {role.permissions.length} permission
                      {role.permissions.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    {!role.isSystem && hasPermission("roles.edit") && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openEdit(role)}
                        leftIcon={<Pencil className="w-3 h-3" />}
                      >
                        Edit
                      </Button>
                    )}
                    {!role.isSystem && hasPermission("roles.delete") && (
                      <Button
                        type="button"
                        variant="danger-outline"
                        size="icon-xs"
                        onClick={() => setRoleToDelete(role)}
                        aria-label={`Delete ${role.name}`}
                        title={`Delete ${role.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {role.permissions.map((permission) => (
                    <Badge
                      key={permission}
                      variant="olive"
                      size="xs"
                      className="font-mono"
                    >
                      {permission}
                    </Badge>
                  ))}
                  {role.permissions.length === 0 && (
                    <span className="text-xs text-stone-400">
                      No permissions assigned
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={formOpen}
        onClose={closeForm}
        title={editingRole ? "Edit role" : "Create custom role"}
        description="Only registered permissions can be assigned."
        size="lg"
        closeOnBackdrop={!saving}
      >
        <form onSubmit={saveRole} className="space-y-5">
          <FormField label="Role name" htmlFor="role-name" required>
            <Input
              id="role-name"
              required
              minLength={2}
              maxLength={60}
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
            />
          </FormField>

          <FormField label="Description" htmlFor="role-description">
            <Textarea
              id="role-description"
              maxLength={300}
              rows={2}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </FormField>

          <div className="space-y-3">
            {PERMISSION_GROUPS.map((group) => (
              <fieldset
                key={group.key}
                className="rounded-xl border border-[#EAE6D8] p-4"
              >
                <legend className="px-1.5 text-xs font-semibold text-[#414B30] uppercase tracking-wider">
                  {group.label}
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2 pt-1">
                  {group.permissions.map((permission) => (
                    <Checkbox
                      key={permission.key}
                      id={`perm-${permission.key}`}
                      checked={form.permissions.includes(permission.key)}
                      onChange={() => togglePermission(permission.key)}
                      label={permission.label}
                      description={permission.key}
                    />
                  ))}
                </div>
              </fieldset>
            ))}
          </div>

          <FormActions
            onCancel={closeForm}
            cancelLabel="Cancel"
            submitLabel={editingRole ? "Save changes" : "Create role"}
            isSubmitting={saving}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(roleToDelete)}
        onClose={() => !deletingRole && setRoleToDelete(null)}
        onConfirm={confirmDeleteRole}
        isLoading={deletingRole}
        variant="danger"
        title="Delete custom role?"
        description={
          roleToDelete
            ? `Delete "${roleToDelete.name}"? Staff currently assigned to this role must be reassigned.`
            : ""
        }
        confirmLabel="Delete role"
      />
    </section>
  );
}
